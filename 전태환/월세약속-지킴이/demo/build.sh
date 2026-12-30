#!/bin/sh
# 서버 없이 눌러보는 체험판(예시 서류 전용)을 demo/dist 에 만든다.
set -e
rm -rf demo/dist; mkdir -p demo/dist/samples; cp public/samples/* demo/dist/samples/; cp src/app/globals.css demo/dist/app.css
npx esbuild demo/main.tsx --bundle --minify --jsx=automatic --alias:@=./src --define:process.env.NODE_ENV='"production"' --outfile=demo/dist/app.js
cat > demo/dist/index.html <<'H'
<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>월세약속 지킴이 체험판</title><meta name="claude:search" content="카톡으로 바꾼 월세와 계약을 AI가 찾아 확인 문자, 변경 계약서 초안, 정정 신고 내용으로 정리하는 앱의 체험판입니다. 지어낸 예시나 직접 적은 대화로 눌러볼 수 있고 정확도 시험도 있습니다. 흰 화면에 파란 버튼을 씁니다. 상가 세입자용 시제품."><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-kr@6.0.1/400.css"><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-kr@6.0.1/600.css"><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-kr@6.0.1/700.css"><link rel="stylesheet" href="app.css"></head><body><div id="app"><p style="padding:40px 20px">월세약속 지킴이를 여는 중이에요.</p></div><script src="app.js"></script></body></html>
H
