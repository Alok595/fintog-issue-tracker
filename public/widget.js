(function () {
  if (window.__managetwpWidgetLoaded) return;
  window.__managetwpWidgetLoaded = true;

  var scriptEl = document.currentScript;
  var serverOrigin = scriptEl
    ? new URL(scriptEl.src).origin
    : window.location.origin;

  // Create floating camera button
  var btn = document.createElement("button");
  btn.type = "button";
  btn.innerText = "📷 Report Issue";
  btn.style.cssText = [
    "position:fixed",
    "right:24px",
    "bottom:24px",
    "z-index:2147483646",
    "background:#4f46e5",
    "color:#ffffff",
    "border:none",
    "border-radius:9999px",
    "padding:12px 18px",
    "font-family:system-ui,-apple-system,sans-serif",
    "font-size:14px",
    "font-weight:600",
    "cursor:pointer",
    "box-shadow:0 10px 25px rgba(79,70,229,0.35)",
  ].join(";");
  document.body.appendChild(btn);

  async function captureTabScreen() {
    var stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser" },
      preferCurrentTab: true,
    });
    var video = document.createElement("video");
    video.srcObject = stream;
    await video.play();

    var canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    stream.getTracks().forEach(function (t) {
      t.stop();
    });
    return canvas.toDataURL("image/png");
  }

  function openAnnotationModal(bgDataUrl) {
    var overlay = document.createElement("div");
    overlay.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:2147483647",
      "background:rgba(0,0,0,0.82)",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "padding:16px",
      "font-family:system-ui,-apple-system,sans-serif",
    ].join(";");

    var card = document.createElement("div");
    card.style.cssText = [
      "width:100%",
      "max-width:860px",
      "background:#09090b",
      "color:#f4f4f5",
      "border:1px solid #27272a",
      "border-radius:16px",
      "padding:18px",
      "display:flex",
      "flex-direction:column",
      "gap:12px",
    ].join(";");

    var toolbar = document.createElement("div");
    toolbar.style.cssText =
      "display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;";

    var tool = "pencil";
    var shapes = [];
    var active = null;

    var toolsRow = document.createElement("div");
    toolsRow.style.cssText = "display:flex;gap:6px;";
    [
      ["pencil", "Pencil"],
      ["arrow", "Arrow"],
      ["circle", "Circle"],
      ["rect", "Rect"],
    ].forEach(function (pair) {
      var tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.innerText = pair[1];
      tBtn.style.cssText =
        "padding:6px 10px;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:#f4f4f5;font-size:12px;cursor:pointer;";
      tBtn.onclick = function () {
        tool = pair[0];
      };
      toolsRow.appendChild(tBtn);
    });

    var undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.innerText = "Undo";
    undoBtn.style.cssText =
      "padding:6px 10px;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:#f4f4f5;font-size:12px;cursor:pointer;";
    undoBtn.onclick = function () {
      shapes.pop();
      redraw();
    };

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.innerText = "✕";
    closeBtn.style.cssText =
      "padding:6px 10px;border-radius:8px;border:none;background:transparent;color:#a1a1aa;font-size:16px;cursor:pointer;";
    closeBtn.onclick = function () {
      overlay.remove();
    };

    var rightTools = document.createElement("div");
    rightTools.style.cssText = "display:flex;gap:8px;align-items:center;";
    rightTools.appendChild(undoBtn);
    rightTools.appendChild(closeBtn);

    toolbar.appendChild(toolsRow);
    toolbar.appendChild(rightTools);

    var canvas = document.createElement("canvas");
    canvas.style.cssText =
      "width:100%;max-height:52vh;object-fit:contain;border-radius:10px;border:1px solid #27272a;background:#000;cursor:crosshair;";

    var bgImg = new Image();
    bgImg.onload = function () {
      canvas.width = bgImg.naturalWidth || 1280;
      canvas.height = bgImg.naturalHeight || 720;
      redraw();
    };
    bgImg.src = bgDataUrl;

    function drawShape(ctx, s) {
      if (s.points.length < 2) return;
      ctx.strokeStyle = "#ef4444";
      ctx.fillStyle = "#ef4444";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      var p0 = s.points[0];
      var p1 = s.points[s.points.length - 1];

      if (s.tool === "pencil") {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        for (var i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x, s.points[i].y);
        }
        ctx.stroke();
      } else if (s.tool === "rect") {
        ctx.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
      } else if (s.tool === "circle") {
        ctx.beginPath();
        ctx.ellipse(
          (p0.x + p1.x) / 2,
          (p0.y + p1.y) / 2,
          Math.abs(p1.x - p0.x) / 2,
          Math.abs(p1.y - p0.y) / 2,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      } else if (s.tool === "arrow") {
        var angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(
          p1.x - 16 * Math.cos(angle - Math.PI / 6),
          p1.y - 16 * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          p1.x - 16 * Math.cos(angle + Math.PI / 6),
          p1.y - 16 * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      }
    }

    function redraw() {
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
      shapes.forEach(function (s) {
        drawShape(ctx, s);
      });
      if (active) drawShape(ctx, active);
    }

    function getPt(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) * canvas.width) / rect.width,
        y: ((e.clientY - rect.top) * canvas.height) / rect.height,
      };
    }

    canvas.onpointerdown = function (e) {
      var pt = getPt(e);
      active = { tool: tool, points: [pt, pt] };
    };
    canvas.onpointermove = function (e) {
      if (!active) return;
      var pt = getPt(e);
      if (active.tool === "pencil") active.points.push(pt);
      else active.points[1] = pt;
      redraw();
    };
    canvas.onpointerup = function () {
      if (!active) return;
      shapes.push(active);
      active = null;
      redraw();
    };

    var nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.placeholder = "Your name (optional)";
    nameInput.style.cssText =
      "padding:8px 12px;border-radius:10px;border:1px solid #27272a;background:#18181b;color:#fff;font-size:13px;";

    var descInput = document.createElement("textarea");
    descInput.rows = 2;
    descInput.placeholder = "Describe the issue...";
    descInput.style.cssText =
      "padding:8px 12px;border-radius:10px;border:1px solid #27272a;background:#18181b;color:#fff;font-size:13px;";

    var submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.innerText = "Submit to ManageTWP";
    submitBtn.style.cssText =
      "align-self:flex-end;padding:10px 16px;border-radius:10px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;";

    submitBtn.onclick = async function () {
      if (!descInput.value.trim()) {
        alert("Please enter a description.");
        return;
      }
      submitBtn.disabled = true;
      submitBtn.innerText = "Sending...";
      try {
        var res = await fetch(serverOrigin + "/api/widget/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            description: descInput.value.trim(),
            dataUrl: canvas.toDataURL("image/png"),
            pageUrl: window.location.href,
            reporterName: nameInput.value.trim() || "External User",
          }),
        });
        if (!res.ok) throw new Error("Upload failed");
        overlay.remove();
        alert("Issue submitted to ManageTWP!");
      } catch (err) {
        alert("Failed to submit issue.");
        submitBtn.disabled = false;
        submitBtn.innerText = "Submit to ManageTWP";
      }
    };

    card.appendChild(toolbar);
    card.appendChild(canvas);
    card.appendChild(nameInput);
    card.appendChild(descInput);
    card.appendChild(submitBtn);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  btn.onclick = async function () {
    try {
      btn.style.display = "none";
      var dataUrl = await captureTabScreen();
      btn.style.display = "block";
      openAnnotationModal(dataUrl);
    } catch (e) {
      btn.style.display = "block";
    }
  };
})();
