// AI background removal for the create-your-cursor page. Website only: an
// extension may not run code fetched from the network, so the extension's copy
// of the page leaves this file out and links here instead.
//
// A small neural network (U²-Netp, salient-object segmentation) marks what the
// picture is of, and everything else is made transparent. It runs in the
// browser: the picture is never uploaded. The network and the runtime that
// executes it are only downloaded when the button is first pressed, from the
// pinned addresses below.
//
//   Model    U²-Netp, Apache-2.0  https://github.com/xuebinqin/U-2-Net
//            ONNX file as published at huggingface.co/BritishWerewolf/U-2-Netp
//   Runtime  ONNX Runtime Web, MIT  https://github.com/microsoft/onnxruntime

const CursorMakerAI = (() => {
  const RUNTIME = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
  const MODEL = 'https://huggingface.co/BritishWerewolf/U-2-Netp/resolve/7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8/onnx/model.onnx';
  const INPUT = 320;                     // the network sees a 320×320 version of the picture
  const MEAN = [0.485, 0.456, 0.406];
  const DEVIATION = [0.229, 0.224, 0.225];
  // The network's answer is soft. Below LOW counts as background and above HIGH
  // as subject, which removes the faint haze it leaves around things.
  const LOW = 0.25;
  const HIGH = 0.75;

  let loading = null;

  function load(onProgress) {
    loading ||= (async () => {
      onProgress('Downloading the AI tool (about 20 MB, the first time only)…');
      const ort = await import(`${RUNTIME}ort.wasm.min.mjs`);
      ort.env.wasm.wasmPaths = RUNTIME;
      ort.env.wasm.numThreads = 1;       // more needs a cross-origin isolated page
      const response = await fetch(MODEL);
      if (!response.ok) throw new Error(`The model could not be downloaded (${response.status}).`);
      const session = await ort.InferenceSession.create(new Uint8Array(await response.arrayBuffer()), { executionProviders: ['wasm'] });
      return { ort, session };
    })();
    loading.catch(() => { loading = null; });   // a failed download can be retried
    return loading;
  }

  function scaled(source, width, height, background) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(source, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  }

  // Returns a copy of `image` (ImageData) with its background made transparent.
  async function removeBackground(image, onProgress = () => {}) {
    const { ort, session } = await load(onProgress);
    onProgress('Removing the background…');
    await new Promise(done => setTimeout(done, 30));   // lets the message appear before the page is busy

    const picture = new OffscreenCanvas(image.width, image.height);
    picture.getContext('2d').putImageData(image, 0, 0);
    const small = scaled(picture, INPUT, INPUT, '#ffffff');
    let brightest = 1;
    for (let offset = 0; offset < small.length; offset += 4) brightest = Math.max(brightest, small[offset], small[offset + 1], small[offset + 2]);
    const area = INPUT * INPUT;
    const input = new Float32Array(3 * area);
    for (let pixel = 0; pixel < area; pixel++) {
      for (let channel = 0; channel < 3; channel++) {
        input[channel * area + pixel] = (small[pixel * 4 + channel] / brightest - MEAN[channel]) / DEVIATION[channel];
      }
    }

    const results = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, INPUT, INPUT]) });
    const mask = results[session.outputNames[0]].data;
    let least = Infinity, most = -Infinity;
    for (let pixel = 0; pixel < area; pixel++) {
      if (mask[pixel] < least) least = mask[pixel];
      if (mask[pixel] > most) most = mask[pixel];
    }
    if (!(most > least)) throw new Error('No subject was found in this picture.');

    const maskImage = new ImageData(INPUT, INPUT);
    for (let pixel = 0; pixel < area; pixel++) {
      const value = (mask[pixel] - least) / (most - least);
      maskImage.data[pixel * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (value - LOW) / (HIGH - LOW))));
    }
    const maskCanvas = new OffscreenCanvas(INPUT, INPUT);
    maskCanvas.getContext('2d').putImageData(maskImage, 0, 0);
    const alpha = scaled(maskCanvas, image.width, image.height);

    const data = new Uint8ClampedArray(image.data);
    let kept = 0;
    for (let offset = 3; offset < data.length; offset += 4) {
      data[offset] = Math.round(data[offset] * alpha[offset] / 255);
      if (data[offset] >= 128) kept++;
    }
    if (!kept) throw new Error('No subject was found in this picture.');
    return new ImageData(data, image.width, image.height);
  }

  return { removeBackground };
})();
