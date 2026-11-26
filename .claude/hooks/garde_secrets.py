#!/usr/bin/env python3
"""PreToolUse : bloque la lecture et l'écriture des fichiers de secrets locaux.

Couvre Read, Edit, Write, MultiEdit, NotebookEdit, Grep (chemin explicite), Bash et PowerShell
(chemins cités), chemins Windows compris : lettre de lecteur, partage UNC, antislashs.
Ne couvre pas un grep récursif sans chemin vers un secret, ni `printenv` dans un conteneur, ni un
chemin assemblé à l'exécution : c'est un filet, pas une barrière. Les permissions `deny` du projet
restent la première ligne.

Code retour 2 et message sur stderr : Claude Code bloque l'appel et montre le message à Claude.
"""
import json
import os
import posixpath
import re
import shlex
import sys

# Modèles versionnables : jamais bloqués.
ALLOWED_SUFFIXES = (".example", ".sample", ".dist", ".template", ".tmpl")
SECRET_NAMES = {
    ".env",
    ".envrc",
    ".netrc",
    "_netrc",  # .netrc de curl et de git sous Windows
    ".npmrc",
    ".pypirc",
    ".git-credentials",
    ".dev.vars",
    "auth.json",
    "credentials.json",
    "secrets.json",
    "secrets.yaml",
    "secrets.yml",
}
SSH_KEYS = {"id_rsa", "id_ed25519", "id_ecdsa", "id_dsa"}
SSH_PUBLIC = {"known_hosts", "known_hosts.old", "config", "authorized_keys"}
SECRET_EXTENSIONS = (".pem", ".key", ".p12", ".pfx", ".jks", ".keystore")
SECRET_PATH_SUFFIXES = (
    "/.config/gh/hosts.yml",
    "/appdata/roaming/github cli/hosts.yml",  # gh sous Windows
    "/.claude/.credentials.json",
    "/.docker/config.json",
    "/.aws/credentials",
    "/.kube/config",
)
DRIVE = re.compile(r"[a-z]:", re.I)
# Windows lit `.env.`, `.env ` et `.env::$DATA` comme `.env` : points, espaces et flux finaux.
WINDOWS_ALIAS = re.compile(r"(?::[^/]*)?[. ]*$")
# Chemin qui ne dépend pas du dossier courant : /…, //serveur/…, C:…, ~…, $VAR…, %VAR%…
ANCHORED = re.compile(r"[/~$%]|[a-z]:", re.I)

# Bash : un segment par commande, lu par shlex, où l'antislash échappe comme dans Bash.
SEPARATORS = re.compile(r"&&|\|\||[;|\n`]|\$\(")
WRAPPERS = {"sudo", "command", "env", "exec", "nohup", "time", "rtk"}
# `bash -lc '…'`, `powershell -Command "…"`, `cmd /c "…"`, `iex "…"` : le mot suivant est une commande.
INLINE_COMMAND = re.compile(r"-[a-z]*c|-command|/[ck]|eval|iex|invoke-expression", re.I)
# `--env-file=.env`, `-Path:.env`, `-LiteralPath:C:\…` : la valeur de l'option.
OPTION_VALUE = re.compile(r"--?[\w-]+[=:](.+)", re.S)
NOT_A_PATH = re.compile(r"[\s(){}'\"]")
BRACED_VARIABLE = re.compile(r"\$\{[^{}]*\}")
# Chemin Windows ancré : ses espaces et ses parenthèses en font partie (C:\Program Files (x86)\…).
WINDOWS_ROOT = re.compile(r"[a-z]:[\\/]|\\\\[\w?.$]|(?:\$(?:env:)?\w+|%\w+%|~)[\\/]", re.I)

# PowerShell : l'accent grave échappe, l'antislash reste un caractère. Les guillemets typographiques
# valent les droits.
SMART_QUOTES = str.maketrans("\u2018\u2019\u201a\u201b\u201c\u201d\u201e", "''''\"\"\"")
POWERSHELL_TOKEN = re.compile(
    r"""
      @'[ \t]*\r?\n(?P<here>.*?)\r?\n'@         # here-string littérale
    | @"[ \t]*\r?\n(?P<here_x>.*?)\r?\n"@       # here-string développée
    | '(?P<single>(?:[^']|'')*)'                # '' pour une apostrophe
    | "(?P<double>(?:`.|[^`"]|"")*)"            # `" ou "" pour un guillemet
    | `(?P<escaped>[^\r\n])                     # caractère échappé
    | <\#.*?(?:\#>|\Z)                          # commentaire de bloc
    | (?<![^\s;|&(){},<>])\#[^\r\n]*            # commentaire, en début de mot
    | `?\r?\n | [\s;|&(){},<>]                  # séparateurs, accent grave en fin de ligne compris
    | (?P<plain>[^\s;|&(){},<>'"`]+|.)          # le reste, guillemet jamais fermé compris
    """,
    re.S | re.X,
)
DOUBLE_ESCAPES = re.compile(r'`(.)|""', re.S)

MESSAGE = (
    "garde-secrets : accès bloqué à un fichier de secrets ({path}). "
    "Lis plutôt le modèle (.env.example) ou la doc ; c'est l'utilisateur qui renseigne les valeurs."
)


def is_secret(path):
    slashed = os.path.expandvars(os.path.expanduser(path.replace("\\", "/"))).replace("\\", "/")
    lower = posixpath.normpath(slashed).lower()
    lower = lower[2:] if DRIVE.match(lower) else lower
    return any(secret_path(form) for form in {lower, WINDOWS_ALIAS.sub("", lower)})


def secret_path(lower):
    name = lower.rsplit("/", 1)[-1]
    if not name or name.endswith(ALLOWED_SUFFIXES):
        return False
    if lower.endswith(SECRET_PATH_SUFFIXES):
        return True
    if "/.ssh/" in lower or lower.startswith(".ssh/"):
        return not (name.endswith(".pub") or name in SSH_PUBLIC)
    if name in SECRET_NAMES or name.startswith(".env.") or name.endswith(".env"):
        return True
    return name in SSH_KEYS or name.endswith(SECRET_EXTENSIONS)


def bash_words(command):
    words = []
    for segment in SEPARATORS.split(command):
        try:
            words += shlex.split(segment)
        except ValueError:
            words += segment.split()
    return words


def powershell_words(command):
    words, parts, expandable = [], [], False
    # La fin de ligne ajoutée clôt le dernier mot.
    for token in POWERSHELL_TOKEN.finditer(command.translate(SMART_QUOTES) + "\n"):
        kind = token.lastgroup
        if kind:
            text = token.group(kind)
            if kind == "single":
                text = text.replace("''", "'")
            elif kind == "double":
                text = DOUBLE_ESCAPES.sub(lambda escape: escape.group(1) or '"', text)
            parts.append(text)
            expandable = expandable or kind in ("double", "here_x")
        elif parts:
            word = "".join(parts)
            words.append(word)
            if expandable:  # "$(Get-Content .env)" : la sous-expression est une commande.
                for inner in word.split("$(")[1:]:
                    words += powershell_words(inner)
            parts, expandable = [], False
    return words


def looks_like_path(word):
    if "\n" in word or "\r" in word:
        return False
    return bool(WINDOWS_ROOT.match(word)) or not NOT_A_PATH.search(BRACED_VARIABLE.sub("", word))


def paths_in_command(command, powershell=False):
    words = powershell_words(command) if powershell else bash_words(command)
    for previous, token in zip([""] + words, words):
        if INLINE_COMMAND.fullmatch(previous):
            yield from paths_in_command(token)
            yield from paths_in_command(token, powershell=True)
        if token in WRAPPERS:
            continue
        if token.startswith("-"):
            option = OPTION_VALUE.fullmatch(token)
            if not option:
                continue
            token = option.group(1)
        # `VAR=.env`, `<.env` : on regarde aussi la valeur et le chemin redirigé.
        for candidate in {token, token.split("=", 1)[-1]}:
            candidate = candidate.lstrip("<>")
            if candidate and looks_like_path(candidate):
                yield candidate


def targets(payload):
    data = payload.get("tool_input") or {}
    tool = payload.get("tool_name")
    if tool in ("Bash", "PowerShell"):
        found = list(paths_in_command(str(data.get("command", "")), tool == "PowerShell"))
    else:
        found = [str(data[key]) for key in ("file_path", "notebook_path", "path") if data.get(key)]
    cwd = str(payload.get("cwd") or os.getcwd()).replace("\\", "/")
    resolved = []
    for path in found:
        slashed = path.replace("\\", "/")
        resolved.append(path if ANCHORED.match(slashed) else posixpath.join(cwd, slashed))
    return resolved


def main():
    try:
        payload = json.load(sys.stdin)
    except ValueError:
        return 0
    for path in targets(payload):
        if is_secret(path):
            print(MESSAGE.format(path=path), file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())