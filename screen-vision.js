/**
 * Living Survivors AI - screen-vision.js
 * Captura ultrarrapida da tela do jogo Project Zomboid em JPEG compactado (640x360)
 * para enviar visao multimodal real ao Gemini junto com a telemetria 3D do Lua!
 */

const { execFile } = require("child_process");

let lastCaptureBase64 = null;
let lastCaptureTimeMs = 0;
let captureInProgress = false;

const PS_CAPTURE_SCRIPT = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$src = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$gSrc = [System.Drawing.Graphics]::FromImage($src)
$gSrc.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$gSrc.Dispose()
$dst = New-Object System.Drawing.Bitmap(640, 360)
$gDst = [System.Drawing.Graphics]::FromImage($dst)
$gDst.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::Bilinear
$gDst.DrawImage($src, 0, 0, 640, 360)
$gDst.Dispose()
$src.Dispose()
$ms = New-Object System.IO.MemoryStream
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]62)
$dst.Save($ms, $codec, $ep)
$dst.Dispose()
[Convert]::ToBase64String($ms.ToArray())
`.trim().replace(/\r?\n/g, "; ");

function captureLiveGameScreenBase64(maxWaitMs = 950) {
  const now = Date.now();
  // Reutiliza o frame se foi capturado nos ultimos 2.5 segundos
  if (lastCaptureBase64 && (now - lastCaptureTimeMs) < 2500) {
    return Promise.resolve(lastCaptureBase64);
  }
  if (captureInProgress) {
    return Promise.resolve(lastCaptureBase64);
  }

  captureInProgress = true;
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        captureInProgress = false;
        resolve(lastCaptureBase64);
      }
    }, maxWaitMs);

    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", PS_CAPTURE_SCRIPT],
      { timeout: maxWaitMs, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        clearTimeout(timer);
        captureInProgress = false;
        if (!settled) {
          settled = true;
          const b64 = (stdout || "").trim();
          if (!err && b64.length > 500) {
            lastCaptureBase64 = b64;
            lastCaptureTimeMs = Date.now();
            resolve(b64);
          } else {
            resolve(lastCaptureBase64);
          }
        }
      }
    );
  });
}

// Mantem um frame fresco pre-aquecido em background a cada 4s para latencia ZERO na hora da fala!
function startBackgroundVisionRefresh(isGameActiveFn) {
  setInterval(() => {
    try {
      if (typeof isGameActiveFn === "function" && !isGameActiveFn()) return;
      captureLiveGameScreenBase64(1500).catch(() => {});
    } catch (e) {}
  }, 4000);
}

module.exports = {
  captureLiveGameScreenBase64,
  startBackgroundVisionRefresh
};
