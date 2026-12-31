#!/bin/zsh -f
unsetopt XTRACE VERBOSE
set -eu
cd "${0:A:h}"
keychain_item=(-s 'bunhong-tulip.market.gemini' -a 'market-agent-v2')
mode=${1:---one}
case "$mode" in
  --save-key)
    print "분홍튤립 상권 에이전트 전용 키를 Mac 키체인에 저장하거나 교체합니다."
    print "password 입력란에 새 API 키를 붙여넣으세요. 확인을 요청하면 같은 키를 다시 입력하세요."
    /usr/bin/security add-generic-password "${keychain_item[@]}" -U -T "" -w
    print "키체인 저장 완료 · 키 값은 표시하지 않습니다."
    exit 0 ;;
  --key-status)
    if /usr/bin/security find-generic-password "${keychain_item[@]}" >/dev/null; then
      print "상권 에이전트 키체인 항목 확인 완료 · API 인증은 별도입니다."
    else
      print -u2 "키체인 항목을 확인할 수 없어요."
      exit 1
    fi
    exit 0 ;;
  --check) count=0 ;;
  --probe) count=1 ;;
  --one) count=1 ;;
  --all) count=20 ;;
  --holdout) count=10 ;;
  --tools) count=3; if (( $# > 1 )); then count=$(( $# - 1 )); fi ;;
  --manual) exec node evaluate.ts --manual ;;
  --chat) count=0 ;;
  --offline) exec node evaluate.ts --offline ;;
  *) exit 2 ;;
esac
if [[ "$mode" == --chat ]]; then
  print "동네 탐색 · 키 없이 실행하려면 --manual을 사용하세요."
elif [[ "$mode" == --check ]]; then
  print "Gemini 모델 정보만 조회합니다. 문장은 보내지 않습니다."
elif [[ "$mode" == --probe ]]; then
  print "Gemini에 Say hello 한 문장만 보내 생성 요청을 확인합니다."
else
  print "가상 문장 ${count}건과 업종·조건 목록을 Gemini에 보냅니다. 취소는 Ctrl+C"
fi
if [[ -z "${GEMINI_API_KEY:-}" ]] && /usr/bin/security find-generic-password "${keychain_item[@]}" >/dev/null 2>&1; then
  if ! GEMINI_API_KEY=$(/usr/bin/security find-generic-password "${keychain_item[@]}" -w); then
    print -u2 "키체인 읽기가 허용되지 않았어요. 요청을 보내지 않았습니다."
    exit 1
  fi
elif [[ -z "${GEMINI_API_KEY:-}" ]]; then
  read -rs 'GEMINI_API_KEY?Gemini API 키를 붙여넣고 Enter를 누르세요 (화면에 표시되지 않음) > '
  print
fi
export GEMINI_API_KEY
exec node evaluate.ts "$mode" "${@:2}"
