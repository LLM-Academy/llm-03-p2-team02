#!/bin/sh
# 서버 없이 눌러보는 체험판(예시 서류 전용)을 demo/dist 에 만든다.
set -e
rm -rf demo/dist; mkdir -p demo/dist/samples; cp public/samples/* demo/dist/samples/; cp src/app/globals.css demo/dist/app.css
npx esbuild demo/main.tsx --bundle --minify --jsx=automatic --alias:@=./src --define:process.env.NODE_ENV='"production"' --outfile=demo/dist/app.js
cat > demo/dist/index.html <<'H'
<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>보상서류 지킴이 체험판</title><meta name="claude:search" content="재개발 상가 세입자가 서류 3장을 비교해 빠지거나 다른 곳을 찾는 앱의 체험판입니다. 지어낸 예시 서류로 확인, 결과, 문의 글까지 눌러볼 수 있습니다. 흰 화면에 파란 버튼과 빨간 펜 표시를 씁니다. 서류 검토 앱 시제품."><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-kr@6.0.1/400.css"><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-kr@6.0.1/600.css"><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-kr@6.0.1/700.css"><link rel="stylesheet" href="app.css"></head><body><div id="app"><p style="padding:40px 20px">보상서류 지킴이를 여는 중이에요.</p></div><script src="app.js"></script></body></html>
H
