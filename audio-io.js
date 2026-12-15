/**
 * Living Survivors AI - audio-io.js
 * Captura nativa multi-microfone simultanea (Windows winmm.dll waveIn 16kHz 16-bit Mono),
 * pre-amplificacao automatica de microfone baixo (DC-cut + High-Pass 90Hz + Auto-Gain),
 * reproducao assincrona de arquivos .wav (System.Media.SoundPlayer) e
 * fallback local de voz feminina PT-BR (System.Speech Maria Desktop),
 * sem exigir instalacao de ffmpeg, Python ou modulos C++ externos.
 */

const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const PS_AUDIO_WORKER_SCRIPT = `
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Speech

$csharp = @"
using System;
using System.IO;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class WinAudioRecorder {
    [StructLayout(LayoutKind.Sequential)]
    public struct WAVEFORMATEX {
        public ushort wFormatTag;
        public ushort nChannels;
        public uint nSamplesPerSec;
        public uint nAvgBytesPerSec;
        public ushort nBlockAlign;
        public ushort wBitsPerSample;
        public ushort cbSize;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct WAVEHDR {
        public IntPtr lpData;
        public uint dwBufferLength;
        public uint dwBytesRecorded;
        public IntPtr dwUser;
        public uint dwFlags;
        public uint dwLoops;
        public IntPtr lpNext;
        public IntPtr reserved;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WAVEINCAPSW {
        public ushort wMid;
        public ushort wPid;
        public uint vDriverVersion;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string szPname;
        public uint dwFormats;
        public ushort wChannels;
        public ushort wReserved1;
    }

    public delegate void WaveInProc(IntPtr hwi, uint uMsg, IntPtr dwInstance, IntPtr dwParam1, IntPtr dwParam2);

    [DllImport("winmm.dll")] public static extern int waveInGetNumDevs();
    [DllImport("winmm.dll", CharSet = CharSet.Unicode)] public static extern int waveInGetDevCapsW(UIntPtr uDeviceID, out WAVEINCAPSW pwic, uint cbwic);
    [DllImport("winmm.dll")] public static extern int waveOutSetVolume(IntPtr hwo, uint dwVolume);
    [DllImport("winmm.dll")] public static extern int waveInOpen(out IntPtr phwi, uint uDeviceID, ref WAVEFORMATEX pwfx, WaveInProc dwCallback, IntPtr dwInstance, uint fdwOpen);
    [DllImport("winmm.dll")] public static extern int waveInPrepareHeader(IntPtr hwi, IntPtr pwh, int cbwh);
    [DllImport("winmm.dll")] public static extern int waveInUnprepareHeader(IntPtr hwi, IntPtr pwh, int cbwh);
    [DllImport("winmm.dll")] public static extern int waveInAddBuffer(IntPtr hwi, IntPtr pwh, int cbwh);
    [DllImport("winmm.dll")] public static extern int waveInStart(IntPtr hwi);
    [DllImport("winmm.dll")] public static extern int waveInReset(IntPtr hwi);
    [DllImport("winmm.dll")] public static extern int waveInClose(IntPtr hwi);

    private static IntPtr hWaveIn = IntPtr.Zero;
    private static IntPtr[] hdrPtrs = null;
    private static IntPtr[] dataPtrs = null;
    private static MemoryStream pcmStream = null;
    private static volatile bool isRecording = false;
    private static volatile int maxPeak = 0;
    private static string targetWavPath = "";
    private static string activeDeviceName = "Padrao do Windows";
    private static WaveInProc callbackKeepAlive = null;
    private static readonly object syncLock = new object();

    private const uint WAVE_MAPPER = 0xFFFFFFFF;
    private const uint CALLBACK_FUNCTION = 0x00030000;
    private const uint WIM_DATA = 0x3C0;
    private const int BUF_COUNT = 6;
    private const int BUF_BYTES = 6400; // 200ms @ 16kHz 16-bit mono

    public static string GetDeviceName(uint devId) {
        if (devId == WAVE_MAPPER) return "Windows Default Mapper";
        try {
            WAVEINCAPSW caps;
            int rc = waveInGetDevCapsW((UIntPtr)devId, out caps, (uint)Marshal.SizeOf(typeof(WAVEINCAPSW)));
            if (rc == 0 && !string.IsNullOrWhiteSpace(caps.szPname)) {
                return caps.szPname.Replace(":", " ").Trim();
            }
        } catch {}
        return "Mic #" + devId;
    }

    public static string ListDevicesSummary() {
        int n = waveInGetNumDevs();
        if (n <= 0) return "Nenhum";
        List<string> names = new List<string>();
        for (uint i = 0; i < (uint)n; i++) {
            names.Add("[" + i + "] " + GetDeviceName(i));
        }
        return string.Join(" | ", names.ToArray());
    }

    private static void OnWaveIn(IntPtr hwi, uint uMsg, IntPtr dwInstance, IntPtr dwParam1, IntPtr dwParam2) {
        if (uMsg != WIM_DATA || dwParam1 == IntPtr.Zero) return;
        lock (syncLock) {
            if (pcmStream == null) return;
            WAVEHDR hdr = (WAVEHDR)Marshal.PtrToStructure(dwParam1, typeof(WAVEHDR));
            if (hdr.dwBytesRecorded > 0 && hdr.lpData != IntPtr.Zero) {
                byte[] chunk = new byte[hdr.dwBytesRecorded];
                Marshal.Copy(hdr.lpData, chunk, 0, (int)hdr.dwBytesRecorded);
                pcmStream.Write(chunk, 0, chunk.Length);

                for (int i = 0; i + 1 < chunk.Length; i += 2) {
                    short s = (short)(chunk[i] | (chunk[i + 1] << 8));
                    int abs = s == short.MinValue ? 32767 : Math.Abs((int)s);
                    if (abs > maxPeak) maxPeak = abs;
                }
            }
            if (isRecording && hWaveIn != IntPtr.Zero) {
                waveInAddBuffer(hWaveIn, dwParam1, Marshal.SizeOf(typeof(WAVEHDR)));
            }
        }
    }

    public static string StartRecording(string outPath) {
        StopRecording();
        int devs = waveInGetNumDevs();
        if (devs <= 0) {
            return "ERR:Nenhum microfone detectado no Windows.";
        }

        lock (syncLock) {
            targetWavPath = outPath;
            pcmStream = new MemoryStream();
            maxPeak = 0;
            callbackKeepAlive = new WaveInProc(OnWaveIn);

            WAVEFORMATEX fmt = new WAVEFORMATEX();
            fmt.wFormatTag = 1; // PCM
            fmt.nChannels = 1;
            fmt.nSamplesPerSec = 16000;
            fmt.wBitsPerSample = 16;
            fmt.nBlockAlign = 2;
            fmt.nAvgBytesPerSec = 32000;
            fmt.cbSize = 0;

            // Usa WAVE_MAPPER (Dispositivo Padrao do Windows - exatamente o mesmo do Gravador de Voz do Windows)
            activeDeviceName = "Padrao do Windows (WAVE_MAPPER)";
            int rc = waveInOpen(out hWaveIn, WAVE_MAPPER, ref fmt, callbackKeepAlive, IntPtr.Zero, CALLBACK_FUNCTION);
            if (rc != 0 || hWaveIn == IntPtr.Zero) {
                // Se WAVE_MAPPER falhar, tenta o dispositivo 0
                activeDeviceName = GetDeviceName(0);
                rc = waveInOpen(out hWaveIn, 0, ref fmt, callbackKeepAlive, IntPtr.Zero, CALLBACK_FUNCTION);
            }

            if (rc != 0 || hWaveIn == IntPtr.Zero) {
                hWaveIn = IntPtr.Zero;
                return "ERR:Falha ao abrir microfone (winmm code " + rc + "). Verifique permissoes de microfone no Windows.";
            }

            hdrPtrs = new IntPtr[BUF_COUNT];
            dataPtrs = new IntPtr[BUF_COUNT];
            int hdrSize = Marshal.SizeOf(typeof(WAVEHDR));

            for (int i = 0; i < BUF_COUNT; i++) {
                dataPtrs[i] = Marshal.AllocHGlobal(BUF_BYTES);
                WAVEHDR hdr = new WAVEHDR();
                hdr.lpData = dataPtrs[i];
                hdr.dwBufferLength = (uint)BUF_BYTES;
                hdrPtrs[i] = Marshal.AllocHGlobal(hdrSize);
                Marshal.StructureToPtr(hdr, hdrPtrs[i], false);
                waveInPrepareHeader(hWaveIn, hdrPtrs[i], hdrSize);
                waveInAddBuffer(hWaveIn, hdrPtrs[i], hdrSize);
            }

            isRecording = true;
            int st = waveInStart(hWaveIn);
            if (st != 0) {
                isRecording = false;
                return "ERR:Falha ao iniciar captura de audio (code " + st + ").";
            }
            return "OK:" + devs;
        }
    }

    public static string StopRecording() {
        byte[] pcmBytes = null;
        int peak = 0;
        string outPath = "";
        string devName = activeDeviceName;

        lock (syncLock) {
            if (hWaveIn == IntPtr.Zero) {
                return "IDLE";
            }
            isRecording = false;
            outPath = targetWavPath;
        }

        // waveInReset devolve buffers pendentes via callback antes de fechar
        waveInReset(hWaveIn);

        lock (syncLock) {
            int hdrSize = Marshal.SizeOf(typeof(WAVEHDR));
            if (hdrPtrs != null) {
                for (int i = 0; i < hdrPtrs.Length; i++) {
                    if (hdrPtrs[i] != IntPtr.Zero) {
                        waveInUnprepareHeader(hWaveIn, hdrPtrs[i], hdrSize);
                        Marshal.FreeHGlobal(hdrPtrs[i]);
                    }
                    if (dataPtrs != null && dataPtrs[i] != IntPtr.Zero) {
                        Marshal.FreeHGlobal(dataPtrs[i]);
                    }
                }
            }
            hdrPtrs = null;
            dataPtrs = null;

            waveInClose(hWaveIn);
            hWaveIn = IntPtr.Zero;

            if (pcmStream != null) {
                pcmBytes = pcmStream.ToArray();
                pcmStream.Dispose();
                pcmStream = null;
            }
            peak = maxPeak;
        }

        if (pcmBytes == null) pcmBytes = new byte[0];

        if (!string.IsNullOrEmpty(outPath)) {
            using (FileStream fs = new FileStream(outPath, FileMode.Create, FileAccess.Write))
            using (BinaryWriter bw = new BinaryWriter(fs)) {
                int dataLen = pcmBytes.Length;
                bw.Write(System.Text.Encoding.ASCII.GetBytes("RIFF"));
                bw.Write(36 + dataLen);
                bw.Write(System.Text.Encoding.ASCII.GetBytes("WAVEfmt "));
                bw.Write(16);
                bw.Write((ushort)1);
                bw.Write((ushort)1);
                bw.Write((uint)16000);
                bw.Write((uint)32000);
                bw.Write((ushort)2);
                bw.Write((ushort)16);
                bw.Write(System.Text.Encoding.ASCII.GetBytes("data"));
                bw.Write(dataLen);
                bw.Write(pcmBytes);
            }
        }

        return "OK:" + pcmBytes.Length + ":" + peak + ":0:" + devName;
    }
}
"@

Add-Type -TypeDefinition $csharp -Language CSharp
try { [WinAudioRecorder]::waveOutSetVolume([IntPtr]::Zero, [uint32]::MaxValue) | Out-Null } catch {}

$player = New-Object System.Media.SoundPlayer
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Volume = 100
try {
    $ptVoice = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like "pt-*" } | Select-Object -First 1
    if ($ptVoice) {
        $synth.SelectVoice($ptVoice.VoiceInfo.Name)
    }
} catch {}

Write-Output '{"id":"init","ok":true,"ready":true}'

while (($line = [Console]::In.ReadLine()) -ne $null) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $id = "0"
    try {
        $req = $line | ConvertFrom-Json
        $id = [string]$req.id
        $cmd = [string]$req.cmd

        if ($cmd -eq "start_rec") {
            $res = [WinAudioRecorder]::StartRecording([string]$req.file)
            if ($res.StartsWith("OK:")) {
                $parts = $res.Split(":")
                $opened = [int]$parts[1]
                $resp = @{ id = $id; ok = $true; opened = $opened; status = $res } | ConvertTo-Json -Compress
                Write-Output $resp
            } else {
                $resp = @{ id = $id; ok = $false; error = $res } | ConvertTo-Json -Compress
                Write-Output $resp
            }
        }
        elseif ($cmd -eq "stop_rec") {
            $res = [WinAudioRecorder]::StopRecording()
            if ($res.StartsWith("OK:")) {
                $parts = $res.Split(":")
                $bytes = [int]$parts[1]
                $peak = [int]$parts[2]
                $rms = [int]$parts[3]
                $devName = if ($parts.Length -ge 5) { $parts[4] } else { "Padrao" }
                $resp = @{ id = $id; ok = $true; bytes = $bytes; peak = $peak; rms = $rms; deviceName = $devName } | ConvertTo-Json -Compress
                Write-Output $resp
            } else {
                $resp = @{ id = $id; ok = $false; error = $res } | ConvertTo-Json -Compress
                Write-Output $resp
            }
        }
        elseif ($cmd -eq "play_wav") {
            try { $player.Stop() } catch {}
            $player.SoundLocation = [string]$req.file
            $player.Load()
            $player.Play()
            $resp = @{ id = $id; ok = $true } | ConvertTo-Json -Compress
            Write-Output $resp
        }
        elseif ($cmd -eq "stop_play") {
            try { $player.Stop() } catch {}
            $resp = @{ id = $id; ok = $true } | ConvertTo-Json -Compress
            Write-Output $resp
        }
        elseif ($cmd -eq "sapi_tts") {
            $outFile = [string]$req.file
            $rate = if ($null -ne $req.rate) { [int]$req.rate } else { 1 }
            $synth.Rate = $rate
            $fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
            $ms = New-Object System.IO.MemoryStream
            $synth.SetOutputToAudioStream($ms, $fmt)
            $synth.Speak([string]$req.text)
            $synth.SetOutputToNull()
            [System.IO.File]::WriteAllBytes($outFile, $ms.ToArray())
            $ms.Dispose()
            $resp = @{ id = $id; ok = $true } | ConvertTo-Json -Compress
            Write-Output $resp
        }
        elseif ($cmd -eq "ping") {
            $devs = [WinAudioRecorder]::waveInGetNumDevs()
            $summary = [WinAudioRecorder]::ListDevicesSummary()
            $resp = @{ id = $id; ok = $true; micDevices = $devs; micSummary = $summary } | ConvertTo-Json -Compress
            Write-Output $resp
        }
    } catch {
        $errResp = @{ id = $id; ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
        Write-Output $errResp
    }
}
`;

/**
 * Normalizador inteligente e limpo de áudio de microfone:
 * - Se o áudio já tem volume normal (pico >= 3500), NÃO mexe em nada (100% natural, sem distorção);
 * - Se o microfone capturou fala um pouco baixa (pico entre 30 e 3500), aplica ganho linear suave (máx 4.5x)
 *   sem filtros destrutivos ou compressão não-linear, mantendo os formantes da voz intactos para a IA!
 */
function normalizeAudioIfQuiet(rawWavBuf) {
  if (!rawWavBuf || rawWavBuf.length <= 44) {
    return { wavBuffer: rawWavBuf, rawPeak: 0, boostedPeak: 0, appliedGain: 1.0 };
  }
  const headerSize = 44;
  const sampleCount = Math.floor((rawWavBuf.length - headerSize) / 2);
  if (sampleCount < 16) {
    return { wavBuffer: rawWavBuf, rawPeak: 0, boostedPeak: 0, appliedGain: 1.0 };
  }

  let maxPeak = 0;
  for (let i = 0; i < sampleCount; i++) {
    const s = Math.abs(rawWavBuf.readInt16LE(headerSize + i * 2));
    if (s > maxPeak) maxPeak = s;
  }

  if (maxPeak >= 3500 || maxPeak <= 25) {
    return { wavBuffer: rawWavBuf, rawPeak: maxPeak, boostedPeak: maxPeak, appliedGain: 1.0 };
  }

  const targetPeak = 16000;
  const gain = Math.min(4.5, targetPeak / maxPeak);
  const outBuf = Buffer.alloc(rawWavBuf.length);
  rawWavBuf.copy(outBuf);

  let newPeak = 0;
  for (let i = 0; i < sampleCount; i++) {
    const s = rawWavBuf.readInt16LE(headerSize + i * 2);
    const scaled = Math.max(-32767, Math.min(32767, Math.round(s * gain)));
    const absVal = Math.abs(scaled);
    if (absVal > newPeak) newPeak = absVal;
    outBuf.writeInt16LE(scaled, headerSize + i * 2);
  }

  return {
    wavBuffer: outBuf,
    rawPeak: maxPeak,
    boostedPeak: newPeak,
    appliedGain: Math.round(gain * 10) / 10
  };
}

const enhanceCapturedMicWav = normalizeAudioIfQuiet;

class WindowsAudioIO {
  constructor() {
    this.proc = null;
    this.ready = false;
    this.reqSeq = 0;
    this.pending = new Map();
    this.stdoutBuf = "";
    this.tempDir = path.join(os.tmpdir(), "living_survivors_ai_audio");
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }
    this.workerScriptPath = path.join(this.tempDir, "audio_worker.ps1");
    fs.writeFileSync(this.workerScriptPath, "\uFEFF" + PS_AUDIO_WORKER_SCRIPT, "utf8");
    this.isRecording = false;
    this.currentCaptureFile = path.join(this.tempDir, "mic_capture.wav");
  }

  ensureStarted() {
    if (this.proc && !this.proc.killed) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      this.ready = false;
      this.proc = spawn("powershell.exe", [
        "-NoProfile",
        "-ExecutionPolicy", "Bypass",
        "-File", this.workerScriptPath
      ], {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true
      });

      const initTimeout = setTimeout(() => {
        resolve();
      }, 6500);

      this.proc.stdout.setEncoding("utf8");
      this.proc.stdout.on("data", (chunk) => {
        this.stdoutBuf += chunk;
        let idx;
        while ((idx = this.stdoutBuf.indexOf("\n")) >= 0) {
          const line = this.stdoutBuf.slice(0, idx).trim();
          this.stdoutBuf = this.stdoutBuf.slice(idx + 1);
          if (!line || !line.startsWith("{")) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.id === "init") {
              this.ready = true;
              clearTimeout(initTimeout);
              resolve();
            } else if (this.pending.has(String(msg.id))) {
              const p = this.pending.get(String(msg.id));
              this.pending.delete(String(msg.id));
              clearTimeout(p.timer);
              p.resolve(msg);
            }
          } catch (e) {}
        }
      });

      this.proc.on("exit", () => {
        this.proc = null;
        this.ready = false;
        this.isRecording = false;
        for (const [, p] of this.pending) {
          clearTimeout(p.timer);
          p.resolve({ ok: false, error: "Audio worker encerrado." });
        }
        this.pending.clear();
      });
    });
  }

  async sendCommand(cmd, params = {}, timeoutMs = 10000) {
    await this.ensureStarted();
    if (!this.proc || !this.proc.stdin.writable) {
      return { ok: false, error: "Worker de audio indisponivel." };
    }
    const id = String(++this.reqSeq);
    const payload = JSON.stringify({ id, cmd, ...params }) + "\n";

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, error: `Timeout no comando de audio: ${cmd}` });
      }, timeoutMs);

      this.pending.set(id, { resolve, timer });
      this.proc.stdin.write(payload, "utf8");
    });
  }

  async startRecording() {
    await this.stopPlayback();
    const res = await this.sendCommand("start_rec", { file: this.currentCaptureFile }, 6000);
    if (res.ok) {
      this.isRecording = true;
    }
    return res;
  }

  async stopRecording() {
    this.isRecording = false;
    const res = await this.sendCommand("stop_rec", {}, 6000);
    if (!res.ok) {
      return res;
    }
    const bytes = Number(res.bytes || 0);
    const durationSec = bytes / 32000; // 16000 Hz * 2 bytes
    return {
      ok: true,
      filePath: this.currentCaptureFile,
      bytes,
      durationSec: Math.round(durationSec * 100) / 100,
      peak: Number(res.peak || 0),
      rms: Number(res.rms || 0),
      deviceName: String(res.deviceName || "Padrao")
    };
  }

  async cancelRecording() {
    if (this.isRecording) {
      this.isRecording = false;
      await this.sendCommand("stop_rec", {}, 4000);
    }
  }

  async playWav(filePath) {
    if (!fs.existsSync(filePath)) {
      return { ok: false, error: "Arquivo WAV nao encontrado." };
    }
    return this.sendCommand("play_wav", { file: filePath }, 6000);
  }

  async stopPlayback() {
    return this.sendCommand("stop_play", {}, 3000);
  }

  async synthesizeSapiFallbackPcm(text, rate = 2) {
    const outRawPath = path.join(this.tempDir, `sapi_fallback_${Date.now()}.pcm`);
    const res = await this.sendCommand("sapi_tts", { text, file: outRawPath, rate }, 12000);
    if (res.ok && fs.existsSync(outRawPath)) {
      const buf = fs.readFileSync(outRawPath);
      try { fs.unlinkSync(outRawPath); } catch (e) {}
      return buf;
    }
    throw new Error(res.error || "Falha no fallback local SAPI TTS.");
  }

  async getStatus() {
    const res = await this.sendCommand("ping", {}, 4000);
    return {
      ready: this.ready,
      isRecording: this.isRecording,
      micDevices: res.ok ? Number(res.micDevices || 0) : 0,
      micSummary: res.ok ? String(res.micSummary || "") : ""
    };
  }
}

module.exports = {
  audioIO: new WindowsAudioIO(),
  enhanceCapturedMicWav
};
