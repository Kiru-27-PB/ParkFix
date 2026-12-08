(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const user = () => { try { return JSON.parse(localStorage.getItem("parkfix_user") || "{}"); } catch { return {}; } };
  const name = () => user().name || user().full_name || user().username || "Citizen";
  const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const showAlert = (message, type="success") => {
    const host = $("#alertHost");
    if (!host) { alert(message); return; }
    host.innerHTML = `<div class="alert alert-${type} alert-dismissible fade show" role="alert">${esc(message)}<button type="button" class="btn-close" data-bs-dismiss="alert"></button></div>`;
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const setBusy = (button, busy, label="Please wait...") => {
    if (!button) return;
    if (busy) { button.dataset.originalText = button.innerHTML; button.disabled = true; button.innerHTML = label; }
    else { button.disabled = false; button.innerHTML = button.dataset.originalText || "Submit"; }
  };
  const listFrom = data => Array.isArray(data) ? data : (data.parks || data.complaints || data.data || data.results || []);
  const statusClass = s => String(s || "pending").toLowerCase().replace(/\s+/g,"-");

  // Shared navigation user greeting and sign-out.
  $$("[data-user-name]").forEach(el => el.textContent = name());
  $$("[data-logout]").forEach(el => el.addEventListener("click", () => {
    localStorage.removeItem("parkfix_token"); localStorage.removeItem("parkfix_user"); location.href="login.html";
  }));

  // Registration
  const registerForm = $("#registerForm");
  if (registerForm) registerForm.addEventListener("submit", async e => {
    e.preventDefault(); const btn = $("button[type=submit]", registerForm); setBusy(btn,true,"Creating account...");
    const payload = Object.fromEntries(new FormData(registerForm).entries());
    try { await ParkFixAPI.register(payload); showAlert("Registration successful. You can now log in."); setTimeout(()=>location.href="login.html",900); }
    catch(err) { showAlert(err.message,"danger"); } finally { setBusy(btn,false); }
  });

  // Login
  const loginForm = $("#loginForm");
  if (loginForm) loginForm.addEventListener("submit", async e => {
    e.preventDefault(); const btn = $("button[type=submit]", loginForm); setBusy(btn,true,"Signing in...");
    const payload = Object.fromEntries(new FormData(loginForm).entries());
    try {
      const data = await ParkFixAPI.login(payload);
      if (!data.user) localStorage.setItem("parkfix_user", JSON.stringify({name: payload.name || payload.email}));
      location.href="dashboard.html";
    } catch(err) { showAlert(err.message,"danger"); } finally { setBusy(btn,false); }
  });

  // Parks listing
  const parksGrid = $("#parksGrid");
  if (parksGrid) (async()=>{
    try {
      const parks = listFrom(await ParkFixAPI.parks());
      parksGrid.innerHTML = parks.length ? parks.map((p,i)=>`
        <div class="col-md-6 col-xl-4"><article class="card park-card h-100">
          <img class="park-img w-100" src="${esc(p.image_url || p.image || '../images/park-placeholder.svg')}" alt="${esc(p.name || "Park")}">
          <div class="card-body"><div class="d-flex justify-content-between gap-2"><h5 class="fw-bold">${esc(p.name || p.park_name || "Community Park")}</h5><span class="badge badge-soft align-self-start">${esc(p.area || p.location || "Local area")}</span></div>
          <p class="muted mb-0">${esc(p.description || p.address || "A green space in your community.")}</p></div></article></div>`).join("") :
        `<div class="col-12"><div class="empty-state">No parks are available right now.</div></div>`;
    } catch(err) { parksGrid.innerHTML=`<div class="col-12"><div class="alert alert-warning">Unable to load parks: ${esc(err.message)}</div></div>`; }
  })();

  // Complaint report: parks dropdown is populated from GET /parks.
  const reportForm = $("#reportForm");
  if (reportForm) {
    const select = $("#park_id");
    ParkFixAPI.parks().then(data => {
      const parks=listFrom(data);
      select.innerHTML='<option value="">Select a park</option>'+parks.map(p=>`<option value="${esc(p.id ?? p.park_id ?? p.name)}">${esc(p.name || p.park_name || "Park")}</option>`).join("");
    }).catch(()=>{ select.innerHTML='<option value="">Enter park name in description if list unavailable</option>'; });
    reportForm.addEventListener("submit", async e => {
      e.preventDefault(); const btn=$("button[type=submit]",reportForm); setBusy(btn,true,"Submitting...");
      const payload=Object.fromEntries(new FormData(reportForm).entries());
      if (!payload.park_id) delete payload.park_id;
      try { const result=await ParkFixAPI.reportComplaint(payload); showAlert(`Complaint submitted successfully${result.complaint_id ? `. Reference: ${result.complaint_id}` : ""}.`); reportForm.reset(); }
      catch(err){showAlert(err.message,"danger");} finally{setBusy(btn,false);}
    });
  }

  // Complaint history / dashboard recent complaints
  const complaintsTable = $("#complaintsTable");
  const recentList = $("#recentComplaints");
  if (complaintsTable || recentList) (async()=>{
    try {
      const items=listFrom(await ParkFixAPI.complaints());
      if (complaintsTable) complaintsTable.innerHTML=items.length ? items.map(c=>`<tr>
        <td class="fw-semibold">${esc(c.complaint_id || c.id || "—")}</td><td>${esc(c.title || c.subject || c.category || "Park complaint")}</td>
        <td>${esc(c.park_name || c.park || "—")}</td><td><span class="status ${statusClass(c.status)}">${esc(c.status || "Pending")}</span></td>
        <td>${esc(c.created_at || c.date || "—")}</td><td><a class="btn btn-sm btn-outline-success" href="track.html?id=${encodeURIComponent(c.complaint_id || c.id || "")}">Track</a></td></tr>`).join("") :
        `<tr><td colspan="6"><div class="empty-state">You haven't reported any complaints yet.</div></td></tr>`;
      if (recentList) recentList.innerHTML=items.slice(0,4).map(c=>`<div class="d-flex justify-content-between align-items-center py-3 border-bottom"><div><div class="fw-semibold">${esc(c.title || c.subject || c.category || "Park complaint")}</div><small class="muted">#${esc(c.complaint_id || c.id || "—")}</small></div><span class="status ${statusClass(c.status)}">${esc(c.status || "Pending")}</span></div>`).join("") || '<p class="muted mb-0">No complaints yet.</p>';
      const count=$("#complaintCount"); if(count) count.textContent=items.length;
      const pending=$("#pendingCount"); if(pending) pending.textContent=items.filter(c=>statusClass(c.status)==="pending").length;
    } catch(err) {
      const msg=`Could not load complaints: ${esc(err.message)}`;
      if(complaintsTable) complaintsTable.innerHTML=`<tr><td colspan="6"><div class="alert alert-warning">${msg}</div></td></tr>`;
      if(recentList) recentList.innerHTML=`<div class="alert alert-warning">${msg}</div>`;
    }
  })();

  // Track a complaint by ID from query string or form.
  const trackForm=$("#trackForm"), trackResult=$("#trackResult");
  async function track(id) {
    if(!id) { showAlert("Enter a complaint ID to track.","warning"); return; }
    trackResult.innerHTML='<div class="text-center muted py-4">Loading complaint details...</div>';
    try {
      const data=await ParkFixAPI.complaint(id), c=data.complaint || data.data || data;
      trackResult.innerHTML=`<div class="card"><div class="card-body p-4">
        <div class="d-flex flex-wrap justify-content-between gap-2"><div><div class="eyebrow">Complaint reference</div><h4 class="fw-bold mb-1">#${esc(c.complaint_id || c.id || id)}</h4></div><span class="status ${statusClass(c.status)} align-self-start">${esc(c.status || "Pending")}</span></div>
        <hr><h5>${esc(c.title || c.subject || c.category || "Park complaint")}</h5><p class="muted">${esc(c.description || "No description provided.")}</p>
        <div class="row g-3"><div class="col-sm-6"><small class="muted">Park</small><div class="fw-semibold">${esc(c.park_name || c.park || "—")}</div></div><div class="col-sm-6"><small class="muted">Submitted</small><div class="fw-semibold">${esc(c.created_at || c.date || "—")}</div></div></div>
        ${c.admin_remarks || c.remarks ? `<div class="alert alert-light mt-3 mb-0"><strong>Update:</strong> ${esc(c.admin_remarks || c.remarks)}</div>`:""}</div></div>`;
    } catch(err){trackResult.innerHTML=`<div class="alert alert-danger">${esc(err.message)}</div>`;}
  }
  if(trackForm) {
    trackForm.addEventListener("submit",e=>{e.preventDefault();track($("#complaint_id").value.trim());});
    const id=new URLSearchParams(location.search).get("id"); if(id){$("#complaint_id").value=id;track(id);}
  }

  // Profile is based on details returned by login and stored locally.
  const profileForm=$("#profileForm");
  if(profileForm) {
    const u=user();
    ["name","email","phone","address"].forEach(k=>{const el=profileForm.elements[k];if(el && u[k])el.value=u[k];});
    profileForm.addEventListener("submit",e=>{e.preventDefault();const updated={...user(),...Object.fromEntries(new FormData(profileForm).entries())};localStorage.setItem("parkfix_user",JSON.stringify(updated));showAlert("Profile details saved in this browser. Add a profile API endpoint to sync them with the server.");});
  }
})();
