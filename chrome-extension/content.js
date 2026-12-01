(function () {
  if (window.__managetwpExtLoaded) return;
  window.__managetwpExtLoaded = true;

  // Floating pill container on every page
  const wrapper = document.createElement("div");
  wrapper.id = "managetwp-ext-btn";
  wrapper.style.cssText = [
    "position:fixed",
    "right:24px",
    "bottom:24px",
    "z-index:2147483646",
    "display:flex",
    "align-items:center",
    "gap:4px",
    "background:#4f46e5",
    "border-radius:9999px",
    "padding:4px 6px 4px 14px",
    "box-shadow:0 8px 22px rgba(79,70,229,0.4)",
    "font-family:system-ui,-apple-system,sans-serif",
  ].join(";");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.innerText = "📷 Report Issue";
  btn.style.cssText = [
    "background:transparent",
    "color:#ffffff",
    "border:none",
    "padding:6px 6px 6px 0",
    "font-size:13px",
    "font-weight:600",
    "cursor:pointer",
  ].join(";");

  const hideBtn = document.createElement("button");
  hideBtn.type = "button";
  hideBtn.innerText = "✕";
  hideBtn.title = "Hide floating button (Alt+S still works)";
  hideBtn.style.cssText = [
    "background:rgba(255,255,255,0.16)",
    "color:#ffffff",
    "border:none",
    "border-radius:9999px",
    "width:22px",
    "height:22px",
    "font-size:11px",
    "line-height:22px",
    "text-align:center",
    "cursor:pointer",
  ].join(";");

  let isHidden = false;
  let wasDragged = false;

  chrome.storage?.local?.get(["managetwpHidden", "managetwpPos"], (res) => {
    isHidden = Boolean(res?.managetwpHidden);
    if (isHidden) wrapper.remove();
    if (res?.managetwpPos && typeof res.managetwpPos.x === "number") {
      wrapper.style.right = "auto";
      wrapper.style.bottom = "auto";
      wrapper.style.left = `${Math.min(Math.max(8, res.managetwpPos.x), window.innerWidth - 160)}px`;
      wrapper.style.top = `${Math.min(Math.max(8, res.managetwpPos.y), window.innerHeight - 48)}px`;
    }
  });

  // Make the floating pill draggable anywhere on screen
  let dragStart = null;
  wrapper.style.cursor = "grab";
  wrapper.style.touchAction = "none";

  wrapper.addEventListener("pointerdown", (e) => {
    if (e.target === hideBtn) return;
    const rect = wrapper.getBoundingClientRect();
    dragStart = {
      pointerId: e.pointerId,
      pointerX: e.clientX,
      pointerY: e.clientY,
      startLeft: rect.left,
      startTop: rect.top,
    };
    wasDragged = false;
  });

  wrapper.addEventListener("pointermove", (e) => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.pointerX;
    const dy = e.clientY - dragStart.pointerY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      if (!wasDragged) {
        wasDragged = true;
        wrapper.style.cursor = "grabbing";
        try {
          wrapper.setPointerCapture(dragStart.pointerId);
        } catch {
          // Ignore if pointer capture unavailable
        }
      }
    }
    if (!wasDragged) return;

    const maxLeft = window.innerWidth - wrapper.offsetWidth - 8;
    const maxTop = window.innerHeight - wrapper.offsetHeight - 8;
    const nextLeft = Math.min(Math.max(8, dragStart.startLeft + dx), maxLeft);
    const nextTop = Math.min(Math.max(8, dragStart.startTop + dy), maxTop);

    wrapper.style.right = "auto";
    wrapper.style.bottom = "auto";
    wrapper.style.left = `${nextLeft}px`;
    wrapper.style.top = `${nextTop}px`;
  });

  wrapper.addEventListener("pointerup", () => {
    if (!dragStart) return;
    dragStart = null;
    wrapper.style.cursor = "grab";
    if (wasDragged) {
      const rect = wrapper.getBoundingClientRect();
      chrome.storage?.local?.set({
        managetwpPos: { x: rect.left, y: rect.top },
      });
    }
  });

  hideBtn.onclick = (e) => {
    e.stopPropagation();
    isHidden = true;
    wrapper.remove();
    chrome.storage?.local?.set({ managetwpHidden: true });
  };

  wrapper.appendChild(btn);
  wrapper.appendChild(hideBtn);

  function ensureButtonMounted() {
    if (!chrome.runtime?.id) return;
    if (isHidden) return;
    if (window.location.origin === "https://fintogissuetracker.vercel.app") return;
    if (document.getElementById("managetwp-ext-btn")) return;
    const mountTarget = document.body || document.documentElement;
    if (mountTarget) {
      mountTarget.appendChild(wrapper);
    }
  }

  ensureButtonMounted();
  // Keep button visible even if an SPA re-renders document.body
  const mountTimer = setInterval(() => {
    if (!chrome.runtime?.id) {
      clearInterval(mountTimer);
      return;
    }
    ensureButtonMounted();
  }, 1500);

  function triggerCapture(areaMode = false) {
    if (!chrome.runtime?.id) {
      alert("Extension was reloaded. Please refresh this page once.");
      return;
    }
    wrapper.style.display = "none";
    setTimeout(() => {
      chrome.runtime.sendMessage(
        { type: "CAPTURE_VISIBLE_TAB" },
        (response) => {
          wrapper.style.display = isHidden ? "none" : "flex";
          if (chrome.runtime.lastError) {
            alert("ManageTWP: " + chrome.runtime.lastError.message);
            return;
          }
          if (response?.ok && response.dataUrl) {
            if (areaMode) {
              openAreaSelector(response.dataUrl);
            } else {
              openAnnotator(response.dataUrl);
            }
          } else if (response?.error) {
            alert("ManageTWP capture error: " + response.error);
          }
        }
      );
    }, 60);
  }

  function openAreaSelector(fullDataUrl) {
    const existing = document.getElementById("managetwp-area-overlay");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "managetwp-area-overlay";
    overlay.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:2147483647",
      "background:rgba(0,0,0,0.45)",
      "cursor:crosshair",
      "user-select:none",
    ].join(";");

    const hint = document.createElement("div");
    hint.innerText = "Drag to select area • Press Esc to cancel";
    hint.style.cssText = [
      "position:fixed",
      "top:16px",
      "left:50%",
      "transform:translateX(-50%)",
      "background:#09090b",
      "color:#f4f4f5",
      "border:1px solid #3f3f46",
      "padding:6px 14px",
      "border-radius:9999px",
      "font-family:system-ui,-apple-system,sans-serif",
      "font-size:12px",
      "font-weight:600",
      "pointer-events:none",
    ].join(";");

    const box = document.createElement("div");
    box.style.cssText = [
      "position:fixed",
      "border:2px solid #6366f1",
      "background:rgba(99,102,241,0.15)",
      "display:none",
      "pointer-events:none",
    ].join(";");

    overlay.appendChild(hint);
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    let startX = 0;
    let startY = 0;
    let dragging = false;

    function onKeyEsc(e) {
      if (e.key === "Escape") {
        cleanup();
      }
    }
    function cleanup() {
      window.removeEventListener("keydown", onKeyEsc);
      overlay.remove();
    }
    window.addEventListener("keydown", onKeyEsc);

    overlay.onpointerdown = (e) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      box.style.display = "block";
      box.style.left = `${startX}px`;
      box.style.top = `${startY}px`;
      box.style.width = "0px";
      box.style.height = "0px";
    };

    overlay.onpointermove = (e) => {
      if (!dragging) return;
      const x = Math.min(startX, e.clientX);
      const y = Math.min(startY, e.clientY);
      const w = Math.abs(e.clientX - startX);
      const h = Math.abs(e.clientY - startY);
      box.style.left = `${x}px`;
      box.style.top = `${y}px`;
      box.style.width = `${w}px`;
      box.style.height = `${h}px`;
    };

    overlay.onpointerup = (e) => {
      if (!dragging) return;
      dragging = false;
      const x = Math.min(startX, e.clientX);
      const y = Math.min(startY, e.clientY);
      const w = Math.abs(e.clientX - startX);
      const h = Math.abs(e.clientY - startY);
      cleanup();

      if (w < 12 || h < 12) return;

      const img = new Image();
      img.onload = () => {
        const scaleX = img.naturalWidth / window.innerWidth;
        const scaleY = img.naturalHeight / window.innerHeight;
        const sx = Math.max(0, Math.round(x * scaleX));
        const sy = Math.max(0, Math.round(y * scaleY));
        const sw = Math.max(1, Math.round(w * scaleX));
        const sh = Math.max(1, Math.round(h * scaleY));

        const cropCanvas = document.createElement("canvas");
        cropCanvas.width = sw;
        cropCanvas.height = sh;
        const ctx = cropCanvas.getContext("2d");
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        openAnnotator(cropCanvas.toDataURL("image/png"));
      };
      img.src = fullDataUrl;
    };
  }

  btn.onclick = () => {
    if (wasDragged) {
      wasDragged = false;
      return;
    }
    triggerCapture(false);
  };

  window.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.shiftKey) {
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        triggerCapture(false);
      } else if (key === "a") {
        e.preventDefault();
        triggerCapture(true);
      }
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "OPEN_ANNOTATOR" && msg.dataUrl) {
      openAnnotator(msg.dataUrl);
    }
  });

  function openAnnotator(bgDataUrl) {
    const existing = document.getElementById("managetwp-ext-modal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "managetwp-ext-modal";
    overlay.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:2147483647",
      "background:rgba(15,23,42,0.55)",
      "backdrop-filter:blur(4px)",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "padding:16px",
      "font-family:system-ui,-apple-system,sans-serif",
    ].join(";");

    const card = document.createElement("div");
    card.style.cssText = [
      "width:100%",
      "max-width:860px",
      "background:#ffffff",
      "color:#0f172a",
      "border:1px solid #e2e8f0",
      "border-radius:18px",
      "padding:20px",
      "box-shadow:0 24px 48px rgba(15,23,42,0.18)",
      "display:flex",
      "flex-direction:column",
      "gap:14px",
    ].join(";");

    const toolbar = document.createElement("div");
    toolbar.style.cssText =
      "display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding-bottom:10px;border-bottom:1px solid #f1f5f9;";

    let tool = "pencil";
    const shapes = [];
    let active = null;

    const PENCIL_CURSOR =
      `url("data:image/svg+xml,${encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>'
      )}") 2 22, crosshair`;

    const toolsRow = document.createElement("div");
    toolsRow.style.cssText = "display:flex;gap:6px;background:#f1f5f9;padding:4px;border-radius:10px;";
    const toolButtons = [];
    let canvasEl = null;

    function refreshToolStyles() {
      toolButtons.forEach(({ id, el }) => {
        if (id === tool) {
          el.style.background = "#4f46e5";
          el.style.color = "#ffffff";
          el.style.boxShadow = "0 1px 3px rgba(79,70,229,0.3)";
        } else {
          el.style.background = "transparent";
          el.style.color = "#475569";
          el.style.boxShadow = "none";
        }
      });
      if (canvasEl) {
        canvasEl.style.cursor = tool === "pencil" ? PENCIL_CURSOR : "crosshair";
      }
    }

    [
      ["pencil", "✏️ Pencil"],
      ["arrow", "↗ Arrow"],
      ["circle", "◯ Circle"],
      ["rect", "▭ Rect"],
    ].forEach(([id, label]) => {
      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.innerText = label;
      tBtn.style.cssText =
        "padding:6px 12px;border-radius:8px;border:none;font-size:12px;font-weight:600;cursor:pointer;transition:all 0.15s;";
      tBtn.onclick = () => {
        tool = id;
        refreshToolStyles();
      };
      toolButtons.push({ id, el: tBtn });
      toolsRow.appendChild(tBtn);
    });
    refreshToolStyles();

    const rightTools = document.createElement("div");
    rightTools.style.cssText = "display:flex;gap:8px;align-items:center;";

    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.innerText = "Undo";
    undoBtn.style.cssText =
      "padding:6px 12px;border-radius:8px;border:1px solid #e2e8f0;background:#ffffff;color:#334155;font-size:12px;font-weight:500;cursor:pointer;";
    undoBtn.onclick = () => {
      shapes.pop();
      redraw();
    };

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.innerText = "✕";
    closeBtn.style.cssText =
      "padding:6px 10px;border-radius:8px;border:none;background:#f1f5f9;color:#64748b;font-size:14px;font-weight:600;cursor:pointer;";
    closeBtn.onclick = () => overlay.remove();

    if (isHidden) {
      const showPillBtn = document.createElement("button");
      showPillBtn.type = "button";
      showPillBtn.innerText = "Show Floating Btn";
      showPillBtn.style.cssText =
        "padding:6px 12px;border-radius:8px;border:1px solid #c7d2fe;background:#eef2ff;color:#4f46e5;font-size:12px;font-weight:600;cursor:pointer;";
      showPillBtn.onclick = () => {
        isHidden = false;
        chrome.storage?.local?.set({ managetwpHidden: false });
        ensureButtonMounted();
        showPillBtn.remove();
      };
      rightTools.appendChild(showPillBtn);
    }

    rightTools.appendChild(undoBtn);
    rightTools.appendChild(closeBtn);
    toolbar.appendChild(toolsRow);
    toolbar.appendChild(rightTools);

    const canvas = document.createElement("canvas");
    canvasEl = canvas;
    canvas.style.cssText =
      "width:100%;max-height:54vh;object-fit:contain;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;";
    canvas.style.cursor = PENCIL_CURSOR;

    const bgImg = new Image();
    bgImg.onload = () => {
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
      const p0 = s.points[0];
      const p1 = s.points[s.points.length - 1];

      if (s.tool === "pencil") {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < s.points.length; i++) {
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
        const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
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
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
      shapes.forEach((s) => drawShape(ctx, s));
      if (active) drawShape(ctx, active);
    }

    function getPt(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) * canvas.width) / rect.width,
        y: ((e.clientY - rect.top) * canvas.height) / rect.height,
      };
    }

    canvas.onpointerdown = (e) => {
      const pt = getPt(e);
      active = { tool, points: [pt, pt] };
    };
    canvas.onpointermove = (e) => {
      if (!active) return;
      const pt = getPt(e);
      if (active.tool === "pencil") active.points.push(pt);
      else active.points[1] = pt;
      redraw();
    };
    canvas.onpointerup = () => {
      if (!active) return;
      shapes.push(active);
      active = null;
      redraw();
    };

    let currentUser = null;
    let selectedAssignToId = "";
    let selectedCompanyId = "";
    let selectedCompanyName = "Fintog";

    const authBox = document.createElement("div");
    authBox.style.cssText =
      "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;";

    const companySelect = document.createElement("select");
    companySelect.style.cssText =
      "padding:6px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:12px;outline:none;";
    companySelect.onchange = () => {
      selectedCompanyId = companySelect.value;
      const opt = companySelect.options[companySelect.selectedIndex];
      selectedCompanyName = opt?.dataset?.name || "Fintog";
    };

    function loadCompanies() {
      companySelect.innerHTML = "";
      chrome.runtime.sendMessage({ type: "GET_COMPANIES" }, (res) => {
        const list =
          !chrome.runtime.lastError &&
          res?.ok &&
          Array.isArray(res.companies) &&
          res.companies.length > 0
            ? res.companies
            : [{ _id: "", name: "Fintog" }];

        list.forEach((c, idx) => {
          const opt = document.createElement("option");
          opt.value = c._id;
          opt.dataset.name = c.name;
          opt.innerText = `Company: ${c.name}`;
          if (idx === 0) {
            selectedCompanyId = c._id;
            selectedCompanyName = c.name;
          }
          companySelect.appendChild(opt);
        });
      });
    }

    const assignSelect = document.createElement("select");
    assignSelect.style.cssText =
      "padding:6px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:12px;outline:none;";
    assignSelect.onchange = () => {
      selectedAssignToId = assignSelect.value;
    };

    function loadAssignUsers() {
      assignSelect.innerHTML = "";
      const defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.innerText = "Assign to: Open (Anyone)";
      assignSelect.appendChild(defOpt);

      chrome.runtime.sendMessage({ type: "GET_TEAM_USERS" }, (res) => {
        if (
          !chrome.runtime.lastError &&
          res?.ok &&
          Array.isArray(res.users)
        ) {
          res.users
            .filter((u) => u.role === "developer")
            .forEach((u) => {
              const opt = document.createElement("option");
              opt.value = u._id;
              opt.innerText = `Assign to: ${u.name}`;
              assignSelect.appendChild(opt);
            });
        }
      });
    }

    const descInput = document.createElement("textarea");
    descInput.rows = 2;
    descInput.placeholder = "Describe the issue...";
    descInput.style.cssText =
      "padding:10px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:13px;outline:none;resize:vertical;";

    const submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.innerText = "Submit to Fintog";
    submitBtn.style.cssText =
      "align-self:flex-end;padding:10px 18px;border-radius:10px;border:none;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(79,70,229,0.25);";

    function renderAuthSection() {
      authBox.innerHTML = "";
      if (currentUser) {
        const info = document.createElement("div");
        info.style.cssText = "font-size:12px;color:#334155;";
        info.innerHTML = `Reporting as <strong style="color:#0f172a;">${currentUser.name}</strong> <span style="color:#4f46e5;font-weight:600;text-transform:uppercase;font-size:10px;">(${currentUser.role})</span>`;

        const logoutBtn = document.createElement("button");
        logoutBtn.type = "button";
        logoutBtn.innerText = "Switch Account";
        logoutBtn.style.cssText =
          "padding:5px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#475569;font-size:11px;font-weight:500;cursor:pointer;";
        logoutBtn.onclick = () => {
          currentUser = null;
          chrome.storage?.local?.remove(["managetwpUser"]);
          renderAuthSection();
        };

        const rightControls = document.createElement("div");
        rightControls.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:8px;";
        loadCompanies();
        loadAssignUsers();
        rightControls.appendChild(companySelect);
        rightControls.appendChild(assignSelect);
        rightControls.appendChild(logoutBtn);

        authBox.appendChild(info);
        authBox.appendChild(rightControls);
        submitBtn.disabled = false;
        submitBtn.style.opacity = "1";
      } else {
        const emailIn = document.createElement("input");
        emailIn.type = "email";
        emailIn.placeholder = "Email (e.g. alok@fintog.com)";
        emailIn.style.cssText =
          "flex:1;min-width:160px;padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:12px;outline:none;";

        const passIn = document.createElement("input");
        passIn.type = "password";
        passIn.placeholder = "Password";
        passIn.style.cssText =
          "flex:1;min-width:120px;padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:12px;outline:none;";

        const loginBtn = document.createElement("button");
        loginBtn.type = "button";
        loginBtn.innerText = "Sign In";
        loginBtn.style.cssText =
          "padding:7px 14px;border-radius:8px;border:none;background:#4f46e5;color:#fff;font-size:12px;font-weight:600;cursor:pointer;";

        const errSpan = document.createElement("span");
        errSpan.style.cssText = "width:100%;font-size:11px;color:#dc2626;display:none;";

        loginBtn.onclick = () => {
          if (!emailIn.value.trim() || !passIn.value) return;
          loginBtn.disabled = true;
          loginBtn.innerText = "Signing in...";
          errSpan.style.display = "none";

          chrome.runtime.sendMessage(
            {
              type: "EXTENSION_LOGIN",
              payload: { email: emailIn.value.trim(), password: passIn.value },
            },
            (res) => {
              loginBtn.disabled = false;
              loginBtn.innerText = "Sign In";
              if (!chrome.runtime.lastError && res?.ok && res.user) {
                currentUser = res.user;
                chrome.storage?.local?.set({ managetwpUser: res.user });
                renderAuthSection();
              } else {
                errSpan.innerText =
                  res?.error || "Invalid email or password.";
                errSpan.style.display = "block";
              }
            }
          );
        };

        authBox.appendChild(emailIn);
        authBox.appendChild(passIn);
        authBox.appendChild(loginBtn);
        authBox.appendChild(errSpan);
        submitBtn.disabled = true;
        submitBtn.style.opacity = "0.5";
      }
    }

    chrome.storage?.local?.get(["managetwpUser"], (stored) => {
      currentUser = stored?.managetwpUser || null;
      renderAuthSection();
    });

    const errorBanner = document.createElement("div");
    errorBanner.style.cssText =
      "display:none;padding:8px 12px;border-radius:8px;border:1px solid #fecaca;background:#fef2f2;color:#dc2626;font-size:12px;font-weight:500;";

    function showToast(text, isSuccess = false) {
      const existingToast = document.getElementById("managetwp-ext-toast");
      if (existingToast) existingToast.remove();

      const toast = document.createElement("div");
      toast.id = "managetwp-ext-toast";
      toast.innerText = text;
      toast.style.cssText = [
        "position:fixed",
        "right:24px",
        "bottom:80px",
        "z-index:2147483647",
        `background:${isSuccess ? "#059669" : "#1e293b"}`,
        "color:#ffffff",
        "padding:10px 16px",
        "border-radius:12px",
        "font-family:system-ui,-apple-system,sans-serif",
        "font-size:13px",
        "font-weight:600",
        "box-shadow:0 10px 25px rgba(15,23,42,0.22)",
      ].join(";");
      document.body.appendChild(toast);
      if (isSuccess) {
        setTimeout(() => toast.remove(), 3000);
      }
      return toast;
    }

    submitBtn.onclick = () => {
      if (!currentUser) {
        errorBanner.innerText = "Please sign in with your team email & password first.";
        errorBanner.style.display = "block";
        return;
      }
      if (!descInput.value.trim()) {
        descInput.style.borderColor = "#ef4444";
        return;
      }

      errorBanner.style.display = "none";
      const payload = {
        description: descInput.value.trim(),
        dataUrl: canvas.toDataURL("image/png"),
        pageUrl: window.location.href,
        reporterId: currentUser._id,
        reporterName: currentUser.name,
        assignedToId: selectedAssignToId || undefined,
        companyId: selectedCompanyId || undefined,
        companyName: selectedCompanyName || "Fintog",
      };

      // Minimize modal immediately & upload in background
      overlay.style.display = "none";
      const uploadingToast = showToast("⏳ Uploading issue to Fintog...", false);

      chrome.runtime.sendMessage(
        {
          type: "SUBMIT_REPORT",
          payload,
        },
        (res) => {
          uploadingToast.remove();
          if (!chrome.runtime.lastError && res?.ok) {
            overlay.remove();
            showToast("✅ Issue uploaded to Fintog!", true);
          } else {
            // Re-open modal with drawing & text intact so user can resend
            overlay.style.display = "flex";
            submitBtn.disabled = false;
            submitBtn.innerText = "Resend to Fintog";
            const msg =
              chrome.runtime.lastError?.message ||
              res?.error ||
              "Upload failed. Make sure Fintog Issue Tracker is running.";
            errorBanner.innerText = `Failed: ${msg}`;
            errorBanner.style.display = "block";
          }
        }
      );
    };

    card.appendChild(toolbar);
    card.appendChild(canvas);
    card.appendChild(authBox);
    card.appendChild(descInput);
    card.appendChild(errorBanner);
    card.appendChild(submitBtn);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }
})();
