# Bundled browser OCR

These files are loaded on demand from the chart generator's origin. The English
recognizer uses the LSTM core with the portable WebAssembly build.

| Files | Public package | Version |
| --- | --- | --- |
| `tesseract.esm.min.js`, `worker.min.js` | [tesseract.js](https://www.npmjs.com/package/tesseract.js/v/7.0.0) | 7.0.0 |
| `tesseract-core-lstm.wasm.js` | [tesseract.js-core](https://www.npmjs.com/package/tesseract.js-core/v/7.0.0) | 7.0.0 |
| `eng.traineddata.gz` | [@tesseract.js-data/eng](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0), `4.0.0_best_int` | 1.0.0 |

The files are unchanged from the package archives. The Apache-2.0 notices for
the runtime and upstream [English model](https://github.com/tesseract-ocr/tessdata_best)
are included, as are the browser bundle's distributed third-party notices. The
English data package lists MIT for its packaging metadata.

```
64871d76c75609fd5413b88a8171e2ef40deedd77d5875ba23df104b2d05eb29  tesseract.esm.min.js
576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d  worker.min.js
eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680  tesseract-core-lstm.wasm.js
45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91  eng.traineddata.gz
```
