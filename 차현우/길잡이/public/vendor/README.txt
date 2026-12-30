분홍튤립 메모: 회부심 프로젝트(busan-hoe-price, 2026-12-16)에서 그대로 가져왔습니다. paddleocr.js는 진행률을 기다리는 한 줄만, prep.js는 바꾸지 않았습니다.
Apache-2.0 전문은 LICENSE-Apache-2.0.txt에 있습니다. 아래는 원래 설명입니다.

브라우저 OCR용 자체 호스팅 파일 (Tesseract·PaddleOCR은 Apache-2.0, onnxruntime은 MIT)
- tesseract.min.js, worker.min.js: tesseract.js 5.1.1 (https://github.com/naptha/tesseract.js)
- core/*.wasm.js: tesseract.js-core 5.1.1
- tessdata/kor.traineddata: tesseract-ocr/tessdata_fast (한국어, 1.6MB)
외부 CDN 없이 우리 도메인에서만 불러온다. 업그레이드 시 위 버전을 함께 올릴 것.

영수증 기기 판독용 PaddleOCR (2026-12-08 추가, paddleocr.js가 사용)
- ort/: onnxruntime-web 1.31.1 (npm, MIT, https://github.com/microsoft/onnxruntime) — ort.wasm.min.mjs, ort-wasm-simd-threaded.mjs/.wasm
- paddle/rec.onnx: PaddleOCR korean_PP-OCRv5_mobile_rec (Apache-2.0)의 ONNX 변환본 (huggingface.co/monkt/paddleocr-onnx, languages/korean)
- paddle/det.onnx: PaddleOCR PP-OCRv3_mobile_det (Apache-2.0)의 ONNX 변환본 (같은 곳, detection/v3)
- paddle/korean_dict.txt: 위 rec 모델의 글자 목록 11,945자
- 검증: 공식 PaddlePaddle 모델(huggingface.co/PaddlePaddle/korean_PP-OCRv5_mobile_rec, PP-OCRv3_mobile_det)을 paddlepaddle 3.3.1로 돌린 출력과
  ONNX 출력의 최대 차이 rec 4e-6, det 1.4e-7. 글자 목록은 공식 inference.yml의 character_dict와 같음.
  (공식 변환 도구 paddle2onnx는 이 PC의 Windows 앱 제어 정책에 막혀 직접 변환하지 못함)
- sha256: det.onnx ee40e800…b935, rec.onnx 322f1401…eaa, korean_dict.txt a88071c6…d7, ort-wasm-simd-threaded.wasm 4b884c20…001d
- 처음 판독할 때 약 30MB를 받는다(이후 브라우저 캐시). 불러오지 못하면 기존 Tesseract로 읽는다.
