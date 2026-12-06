import * as xb from 'xrblocks';
import { GameManager } from './GameManager';

function bootGame() {
  const options = new xb.Options();
  options.setAppTitle('Nguyên Tố Chiến Trường 3D');
  options.setAppDescription(
    'Đấu trường hành động 3D 8 nguyên tố Băng Thủy Hỏa Thổ Lôi Phong Mộc Âm Dương.'
  );
  // Run directly in full-bleed 3D gameplay mode without blocking XR overlay
  options.xrButton.enabled = false;
  options.enableSimulator = false;
  options.reticles.enabled = false;
  options.stencil = false;

  xb.add(new GameManager());
  void xb.init(options).catch((err) => {
    console.error('Failed to initialize 3D engine:', err);
    const root = document.getElementById('root') ?? document.body;
    const msg = document.createElement('div');
    msg.style.cssText =
      'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:#070b14;color:#f8fafc;font-family:sans-serif;text-align:center;z-index:9999;pointer-events:auto;';
    msg.innerHTML =
      '<div style="max-width:400px;background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;">' +
      '<div style="font-size:16px;font-weight:800;margin-bottom:8px;color:#fbbf24;">Không thể khởi tạo 3D trên trình duyệt này</div>' +
      '<div style="font-size:13px;color:#cbd5e1;line-height:1.5;margin-bottom:14px;">Nếu bạn đang mở từ Zalo / Messenger / TikTok, hãy mở bằng Chrome / Safari, hoặc bấm tải lại nếu WebGL vừa bị tạm khóa.</div>' +
      '<button id="retry-webgl-btn" style="padding:8px 16px;border-radius:8px;border:1px solid #38bdf8;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;">Tải lại trang</button>' +
      '</div>';
    root.appendChild(msg);
    msg.querySelector('#retry-webgl-btn')?.addEventListener('click', () => window.location.reload());
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
