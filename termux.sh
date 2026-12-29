#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

usage() {
  printf '%s\n' \
    'PAVUNA PRIVATE · TERMUX' \
    '  bash termux.sh                 Instala, inicia ou reabre o bot.' \
    '  bash termux.sh dono [número/JID]  Cadastra o dono com o bot rodando.' \
    '  bash termux.sh status         Mostra a sessão e o estado do cadastro.' \
    '  bash termux.sh parar          Encerra o bot e mantém o pareamento.' \
    '  bash termux.sh atualizar      Atualiza manualmente com o bot parado.'
}

case "${1:-}" in
  -h|--help|ajuda) usage; exit 0 ;;
  ""|dono|status|parar|atualizar|_rodar) ;;
  *) usage >&2; exit 2 ;;
esac

if ! command -v pkg >/dev/null; then
  printf '%s\n' 'Abra este projeto no Termux e execute bash termux.sh.' >&2
  exit 1
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
project_dir="$(pwd -P)"
termux_home="$(cd -- "$HOME" && pwd -P)"
case "$project_dir/" in
  "$termux_home/"*) ;;
  *)
    printf '%s\n' 'Extraia o projeto para a pasta HOME do Termux e execute por lá.' >&2
    exit 1
    ;;
esac

session="pavuna"
pavuna_tmux() {
  TMUX= tmux -L pavuna-private "$@"
}

is_running() {
  command -v tmux >/dev/null && pavuna_tmux has-session -t "=$session" 2>/dev/null
}

node_ready() {
  command -v node >/dev/null && node -e '
    const [major, minor] = process.versions.node.split(".").map(Number);
    process.exit(major > 22 || (major === 22 && minor >= 8) ? 0 : 1);
  '
}

install_dependencies() {
  local packages=()
  node_ready || packages+=(nodejs-lts)
  command -v npm >/dev/null || packages+=(npm)
  command -v ffmpeg >/dev/null || packages+=(ffmpeg)
  command -v tmux >/dev/null || packages+=(tmux)
  command -v git >/dev/null || packages+=(git)
  command -v flock >/dev/null || packages+=(util-linux)

  if (("${#packages[@]}" > 0)); then
    printf '%s\n' 'Preparando as dependências do Termux...'
    pkg update -y
    pkg install -y "${packages[@]}"
  fi

  if ! node_ready; then
    printf '%s\n' 'O bot precisa de Node.js 22.8 ou superior. Confira o Node no PATH.' >&2
    return 1
  fi

  node scripts/dependencies.mjs
}

prepare_session() (
  flock -x 9
  if is_running; then
    return 0
  fi

  install_dependencies
  owner_status=0
  node scripts/configure-owner.mjs --configured || owner_status=$?
  if ((owner_status == 1)); then
    node scripts/configure-owner.mjs
  elif ((owner_status != 0)); then
    node scripts/configure-owner.mjs --status
    return 1
  fi
) 9>assets/temp/.pavuna-start.lock

run_bot() {
  local wake_locked=false
  local result=0
  umask 077
  if command -v termux-wake-lock >/dev/null && termux-wake-lock; then
    wake_locked=true
  fi

  trap 'if [[ "$wake_locked" == true ]]; then termux-wake-unlock || true; fi' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
  while true; do
    result=0
    node scripts/supervisor.mjs || result=$?
    if ((result != 75)); then break; fi
  done
  if [[ "$wake_locked" == true ]]; then
    termux-wake-unlock || true
    wake_locked=false
  fi

  if ((result != 0 && result != 130)); then
    printf '\nO bot encerrou com código %s. Pressione Enter para fechar esta tela.' "$result" >&2
    read -r || true
  fi

  exit "$result"
}

case "${1:-}" in
  _rodar)
    run_bot
    ;;
  dono)
    shift
    if ! node_ready; then
      printf '%s\n' 'Execute bash termux.sh uma vez para instalar o Node.js.' >&2
      exit 1
    fi
    exec node scripts/configure-owner.mjs "$@"
    ;;
  atualizar)
    if is_running; then
      printf '%s\n' 'O bot ja verifica atualizacoes automaticamente. Para atualizar manualmente, pare com bash termux.sh parar.'
      exit 1
    fi
    exec node scripts/git-update.mjs
    ;;
  status)
    if is_running; then
      printf '%s\n' 'Sessão Pavuna aberta.'
    else
      printf '%s\n' 'Bot parado.'
    fi
    if node_ready; then
      node scripts/configure-owner.mjs --status
    fi
    ;;
  parar)
    if is_running; then
      pavuna_tmux send-keys -t "=$session" C-c
      printf '%s\n' 'Parada solicitada.'
    else
      printf '%s\n' 'Bot já está parado.'
    fi
    ;;
  "")
    if is_running; then
      pavuna_tmux attach-session -t "=$session"
      exit
    fi

    mkdir -p database assets/temp
    if ! command -v flock >/dev/null; then
      pkg update -y
      pkg install -y util-linux
    fi
    prepare_session

    pavuna_tmux new-session -A -s "$session" -c "$project_dir" \
      "$BASH" "$project_dir/termux.sh" _rodar
    ;;
esac
