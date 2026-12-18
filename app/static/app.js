const $ = (s) => document.querySelector(s);
const state = { products: [], stock: [], systems: [], orders: [], editingProduct: null, editingSystem: null, dataLoaded: false };
const categoryLabels = { profile:"Aluminium profile", accessory:"Accessory", other:"Other" };

// Prevent duplicate requests when a user clicks repeatedly before the server responds.
const pendingRequests = new Map();
let activeSubmittingForm = null;
function releaseForm(form=activeSubmittingForm) {
  if (!form) return;
  form.querySelectorAll('button[type="submit"], button:not([type])').forEach(button => {
    if (button.dataset.pendingSubmit === "true") {
      button.disabled = false;
      button.textContent = button.dataset.originalText || button.textContent;
      delete button.dataset.pendingSubmit;
      delete button.dataset.originalText;
    }
  });
  delete form.dataset.submitting;
  if (activeSubmittingForm === form) activeSubmittingForm = null;
}
document.addEventListener("submit", event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (form.dataset.submitting === "true") {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  form.dataset.submitting = "true";
  activeSubmittingForm = form;
  const submitButton = form.querySelector('button[type="submit"], button:not([type])');
  if (submitButton) {
    submitButton.dataset.originalText = submitButton.textContent;
    submitButton.dataset.pendingSubmit = "true";
    submitButton.disabled = true;
    submitButton.textContent = "Please wait…";
  }
}, true);

async function api(path, options={}) {
  const method = (options.method || "GET").toUpperCase();
  const requestKey = `${method}:${path}:${options.body || ""}`;
  if (pendingRequests.has(requestKey)) return pendingRequests.get(requestKey);
  const request = (async () => {
  const response = await fetch(`/api${path}`, { headers: {"Content-Type":"application/json", ...(options.headers||{})}, ...options });
  const data = await response.json().catch(()=>({detail:"Unexpected server response"}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map(item => {
          const field = Array.isArray(item.loc) ? item.loc.filter(x => x !== "body").join(".") : "";
          return `${field ? field + ": " : ""}${item.msg || "Invalid value"}`;
        }).join("; ")
      : (typeof data.detail === "string" ? data.detail : "Request failed");
    throw new Error(detail);
  }
  return data;
  })();
  pendingRequests.set(requestKey, request);
  try { return await request; }
  finally { pendingRequests.delete(requestKey); }
}
function toast(message) { if (activeSubmittingForm) releaseForm(activeSubmittingForm); const el=$("#toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2800); }
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function prettyNumber(n){return Number(n).toLocaleString(undefined,{maximumFractionDigits:3});}
function displayVariant(variant){
  if(variant?._packaging==="rolls") return "<span class=\"tag\">Roll-based stock (exact roll lengths recorded per receipt)</span>";
  const entries=Object.entries(variant||{}).filter(([k])=>!k.startsWith("_"));
  const tags=entries.map(([k,v])=>{
    const label=k==="length_m"?"Length":k==="color"?"Colour":k;
    const value=k==="length_m"?`${escapeHtml(v)} m`:escapeHtml(v);
    return `<span class="tag">${escapeHtml(label)}: ${value}</span>`;
  }).join("");
  return tags || "Standard";
}
function showView(name) {
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active")); $(`#view-${name}`).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  $("#page-title").textContent=({dashboard:"Dashboard",inventory:"Warehouse inventory",catalog:"Product catalog",systems:"Door systems",orders:"Production orders"})[name];
  if(name==="dashboard")loadDashboard(); if(name==="catalog")renderProducts(); if(name==="inventory")renderStock(); if(name==="systems")renderSystems(); if(name==="orders")renderOrders();
}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
function openModal(title,html){$("#modal-title").textContent=title;$("#modal-content").innerHTML=html;$("#modal-backdrop").classList.add("open");}
function closeModal(){$("#modal-backdrop").classList.remove("open");}
window.closeModal=closeModal;
$("#close-modal").addEventListener("click",closeModal);
$("#modal-backdrop").addEventListener("click",e=>{if(e.target.id==="modal-backdrop")closeModal();});

// Theme preference is local to this browser and does not affect the database.
function setTheme(theme){document.documentElement.dataset.theme=theme;localStorage.setItem("inventar-theme",theme);$("#theme-toggle").textContent=theme==="dark"?"☀":"☾";$("#theme-toggle").title=theme==="dark"?"Switch to light theme":"Switch to dark theme";}
setTheme(localStorage.getItem("inventar-theme")||"light");
$("#theme-toggle").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));

async function refreshAll(){
  const [products,stock,systems,orders]=await Promise.all([api("/products"),api("/stock"),api("/systems"),api("/orders")]);
  state.products=products; state.stock=stock; state.systems=systems; state.orders=orders;
  state.dataLoaded=true;
  renderActiveView();
}
function renderActiveView(){
  const activeView=document.querySelector(".view.active")?.id;
  if(activeView==="view-catalog")renderProducts();
  else if(activeView==="view-inventory")renderStock();
  else if(activeView==="view-systems")renderSystems();
  else if(activeView==="view-orders")renderOrders();
  else if(activeView==="view-dashboard")loadDashboard();
}
async function loadDashboard(){ /* Summary cards were removed from the dashboard; no DOM updates are needed. */ }

function renderProducts(){
  if(!state.dataLoaded){$("#products-table").innerHTML=`<tr><td colspan="6" class="empty">Loading products…</td></tr>`;return;}
  const q=( $("#product-search")?.value||"").toLowerCase();
  const rows=state.products.filter(p=>(p.code+" "+(categoryLabels[p.category]||p.category)).toLowerCase().includes(q));
  $("#products-table").innerHTML=rows.length?rows.map(p=>`<tr>
    <td class="code">${escapeHtml(p.code)}</td><td>${escapeHtml(categoryLabels[p.category]||p.category)}</td><td>${escapeHtml(p.unit)}</td>
    <td>${[p.length?`Length: ${prettyNumber(p.length)} m`:null,p.color?`Color: ${escapeHtml(p.color)}`:null].filter(Boolean).map(v=>`<span class="tag">${v}</span>`).join("")||"—"}</td>
    <td><span class="status-tag active">Active</span></td>
    <td><div class="action-group"><button class="edit-btn" onclick="editProduct(${p.id})">Edit</button><button class="delete-btn" onclick="deleteProduct(${p.id}, this)">Delete</button></div></td></tr>`).join(""):`<tr><td colspan="6" class="empty">No products found.</td></tr>`;
}
$("#product-search").addEventListener("input",renderProducts);
$("#open-product-form").addEventListener("click",()=>productForm());
function productForm(p=null){
  state.editingProduct=p?.id||null;
  const attrs=Object.entries(p?.attributes||{});
  const attributeRows=attrs.length?attrs.map(([key,value])=>attributeRow(key,value)).join(""):attributeRow();
  openModal(p?"Edit product":"Create product definition",`<form id="product-form"><div class="form-grid">
    <div class="field"><label>Category</label><select name="category" required>${["profile","accessory","other"].map(c=>`<option value="${c}" ${p?.category===c?"selected":""}>${categoryLabels[c]}</option>`).join("")}</select></div>
    <div class="field"><label>Product code / name</label><input name="code" required maxlength="100" value="${escapeHtml(p?.code||"")}" placeholder="e.g. DGU167"></div>
    <div class="field"><label>Unit of measure</label><input name="unit" required value="${escapeHtml(p?.unit||"piece")}" placeholder="piece, metre, set..."><small class="muted">Use metre for rubber isolation; most hardware is counted in pieces.</small></div>
    <div class="field"><label>Length (optional, metres)</label><input name="length" type="number" min="0.001" step="any" value="${p?.length??""}" placeholder="e.g. 3 or 20"></div>
    <div class="field"><label>Color (optional)</label><input name="color" value="${escapeHtml(p?.color||"")}" placeholder="e.g. Black, Gold, Silver"></div>
    <div class="field full"><label>Description</label><textarea name="description">${escapeHtml(p?.description||"")}</textarea></div>
  </div><div class="form-actions"><button type="button" class="secondary-btn" onclick="closeModal()">Cancel</button><button class="primary-btn">Save product</button></div></form>`);
  $("#product-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target);const rawLength=f.get("length")?.trim();const payload={category:f.get("category"),code:f.get("code").trim(),unit:f.get("unit").trim(),description:f.get("description"),length:rawLength?Number(rawLength):null,color:f.get("color")?.trim()||""};
    try{await api(p?`/products/${p.id}`:"/products",{method:p?"PUT":"POST",body:JSON.stringify({...payload,active:p?.active??true})});closeModal();await refreshAll();renderProducts();toast("Product saved.");}catch(err){toast(err.message);}
  });
}
function attributeRow(key="",value=""){return `<div class="attribute-row"><input name="attribute_key" aria-label="Attribute name" placeholder="Attribute name" value="${escapeHtml(key)}"><input name="attribute_value" aria-label="Attribute value" placeholder="Value" value="${escapeHtml(value)}"><button type="button" class="small-btn remove-attribute" title="Remove attribute">×</button></div>`;}
window.editProduct=id=>productForm(state.products.find(p=>p.id===id));
const pendingDeletes = new Set();
async function runDelete(key, button, operation) {
  if (pendingDeletes.has(key)) return;
  pendingDeletes.add(key);
  const originalText = button?.textContent;
  if (button) { button.disabled = true; button.textContent = "Deleting…"; }
  try { await operation(); }
  finally { pendingDeletes.delete(key); if (button) { button.disabled = false; button.textContent = originalText; } }
}
window.deleteProduct=async (id,button)=>{const p=state.products.find(x=>x.id===id);if(!p||!confirm(`Delete “${p.code}” from the active catalog? It will be archived so existing stock and historical records remain intact.`))return;await runDelete(`product:${id}`,button,async()=>{try{await api(`/products/${id}`,{method:"DELETE"});await refreshAll();renderProducts();toast("Product archived.");}catch(e){toast(e.message);}});};
window.restoreProduct=async id=>{const p=state.products.find(x=>x.id===id);if(!p)return;try{await api(`/products/${id}`,{method:"PUT",body:JSON.stringify({code:p.code,category:p.category,unit:p.unit,description:p.description,attributes:p.attributes,active:true})});await refreshAll();renderProducts();toast("Product restored.");}catch(e){toast(e.message);}};

$("#open-stock-form").addEventListener("click",stockForm);
function productDisplayName(product){
  const parts=[product.code];
  if(product.length!==null && product.length!==undefined) parts.push(`${prettyNumber(product.length)} m`);
  if(product.color) parts.push(product.color);
  return parts.join(" · ");
}
function searchableProductPicker(inputId, hiddenId, products, selectedCode=null){
  return `<div class="autocomplete-wrap"><input id="${inputId}" class="component-product-search" type="text" autocomplete="off" placeholder="Type product name or code..." value=""><input id="${hiddenId}" name="product_code" type="hidden" value=""><div class="autocomplete-results" id="${inputId}-results"></div></div>`;
}
function wireProductAutocomplete(inputId, hiddenId, products, onSelect, uniqueByName=false){
  const input=document.getElementById(inputId), hidden=document.getElementById(hiddenId), results=document.getElementById(`${inputId}-results`);
  const candidates=uniqueByName
    ? [...new Map(products.filter(p=>p.active).map(p=>[p.code.trim().toLocaleLowerCase(),p])).values()]
    : products.filter(p=>p.active);
  const label=p=>uniqueByName?p.code:productDisplayName(p);
  const render=()=>{
    const q=input.value.trim().toLocaleLowerCase();
    const matches=candidates.filter(p=>!q || label(p).toLocaleLowerCase().includes(q) || (p.code||"").toLocaleLowerCase().includes(q)).slice(0,12);
    results.innerHTML=matches.length?matches.map((p,i)=>`<button type="button" class="autocomplete-option" data-index="${i}"><strong>${escapeHtml(label(p))}</strong><small>${escapeHtml(categoryLabels[p.category]||p.category)}</small></button>`).join(""):`<div class="autocomplete-empty">No matching products</div>`;
    results._matches=matches; results.classList.add("open");
  };
  input.addEventListener("input",()=>{hidden.value="";render();});
  input.addEventListener("focus",render);
  results.addEventListener("mousedown",e=>{
    const option=e.target.closest(".autocomplete-option");if(!option)return;
    const p=results._matches[Number(option.dataset.index)];if(!p)return;
    hidden.value=uniqueByName?p.code:p.id;input.value=label(p);results.classList.remove("open");onSelect?.(p);
  });
  document.addEventListener("click",e=>{if(!e.target.closest(`#${inputId}`)&&!e.target.closest(`#${inputId}-results`))results.classList.remove("open");});
}
function stockForm(){
  const available=state.products.filter(p=>p.active);if(!available.length){toast("Create a product in the catalog first.");return;}
  openModal("Receive incoming stock",`<form id="stock-form">
    <div class="field"><label>Catalog product</label>${searchableProductPicker("receive-product-search","receive-product-id",available)}</div>
    <div class="field" id="receive-quantity-field"><label>Quantity received</label><input name="quantity" type="number" min="0.001" step="any" required></div>
    <div class="field"><label>Note (optional)</label><input name="note" placeholder="Supplier, delivery reference, etc."></div>
    <div class="form-actions"><button type="button" class="secondary-btn" onclick="closeModal()">Cancel</button><button class="primary-btn">Register stock</button></div></form>`);
  let selectedProduct=null;
  wireProductAutocomplete("receive-product-search","receive-product-id",available,p=>{
    selectedProduct=p;
    $("#receive-quantity-field label").textContent=(p.category==="accessory" && ["metre","meter","m"].includes(p.unit.toLowerCase()) && p.length)?"Number of rolls received":`Quantity received (${p.unit})`;
  });
  $("#stock-form").addEventListener("submit",async e=>{
    e.preventDefault();const f=new FormData(e.target),productId=Number($("#receive-product-id").value);
    const product=state.products.find(p=>p.id===productId);
    if(!product||!product.active){toast("Select a product from the suggestions.");return;}
    let quantity=Number(f.get("quantity")),note=(f.get("note")||"").trim();
    if(!(quantity>0)){toast("Enter a valid quantity.");return;}
    // Rubber is stocked in metres, while the catalog length describes metres per roll.
    if(product.category==="accessory" && ["metre","meter","m"].includes(product.unit.toLowerCase()) && product.length){
      const rolls=quantity;quantity=rolls*Number(product.length);
      note=[note,`Received ${rolls} roll(s) × ${prettyNumber(product.length)} m.`].filter(Boolean).join(" ");
    }
    try{
      await api("/stock/receive",{method:"POST",body:JSON.stringify({product_id:product.id,variant:{},quantity,note})});
      closeModal();await refreshAll();renderStock();toast("Incoming stock registered.");
    }catch(err){toast(err.message);}
  });
}

function subtractForm(stockId=null){
  if(!state.stock.length){toast("There is no stock to subtract yet.");return;}
  const selected=stockId||state.stock[0].id;
  openModal("Subtract warehouse stock",`<form id="subtract-form"><div class="field"><label>Inventory item</label><select name="stock_item_id" id="subtract-item">${state.stock.map(s=>`<option value="${s.id}" ${s.id===selected?"selected":""}>${escapeHtml(s.code)} · ${displayVariant(s).replace(/<[^>]*>/g," ")} · ${prettyNumber(s.quantity)} ${escapeHtml(s.unit)}</option>`).join("")}</select></div><div class="field"><label>Quantity to subtract (${escapeHtml(state.stock.find(s=>s.id===selected)?.unit||"")})</label><input name="quantity" type="number" min="0.001" step="any" required></div><div class="field"><label>Reason / description</label><textarea name="note" required placeholder="Briefly explain why this stock is being removed..."></textarea></div><div class="form-actions"><button type="button" class="secondary-btn" onclick="closeModal()">Cancel</button><button class="danger-btn">Confirm subtraction</button></div></form>`);
  const updateUnit=()=>{const item=state.stock.find(s=>s.id===Number($("#subtract-item").value));$("#subtract-form .field:nth-child(2) label").textContent=`Quantity to subtract (${item?.unit||""}; available: ${prettyNumber(item?.quantity||0)})`;$("#subtract-form [name=quantity]").max=item?.quantity||0;};
  $("#subtract-item").addEventListener("change",updateUnit);updateUnit();
  $("#subtract-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target);try{await api(`/stock/${Number(f.get("stock_item_id"))}/subtract`,{method:"POST",body:JSON.stringify({quantity:Number(f.get("quantity")),note:f.get("note")})});closeModal();await refreshAll();renderStock();toast("Stock quantity updated.");}catch(err){toast(err.message);}});
}
function renderStock(){
  if(!state.dataLoaded){$("#stock-table").innerHTML=`<tr><td colspan="7" class="empty">Loading inventory…</td></tr>`;return;}
  const lengthLabel=value=>value!==null&&value!==undefined&&value!==""?`${prettyNumber(value)} m`:"-";
  const colorLabel=value=>value&&String(value).trim()?escapeHtml(value):"-";
  $("#stock-table").innerHTML=state.stock.length?state.stock.map(s=>`<tr><td class="code">${escapeHtml(s.code)}</td><td>${escapeHtml(categoryLabels[s.category]||s.category)}</td><td>${lengthLabel(s.length)}</td><td>${colorLabel(s.color)}</td><td><strong>${prettyNumber(s.quantity)}</strong></td><td>${escapeHtml(s.unit)}</td><td><div class="action-group"><button class="edit-btn" onclick="subtractStock(${s.id})">Subtract</button>${s.quantity===0?`<button class="delete-btn" onclick="deleteStock(${s.id}, this)">Delete</button>`:""}</div></td></tr>`).join(""):`<tr><td colspan="7" class="empty">No stock registered yet.</td></tr>`;
}
window.subtractStock=id=>subtractForm(id);
window.deleteStock=async (id,button)=>{const item=state.stock.find(x=>x.id===id);if(!item||item.quantity!==0)return;if(!confirm(`Remove ${item.code} from warehouse inventory? Historical movements will be preserved.`))return;await runDelete(`stock:${id}`,button,async()=>{try{await api(`/stock/${id}`,{method:"DELETE"});await refreshAll();renderStock();await loadDashboard();toast("Inventory entry removed.");}catch(e){toast(e.message);}});};

$("#open-system-form").addEventListener("click",()=>systemForm());
function systemForm(system=null){
  state.editingSystem=system?.id||null;
  const components=system?.components?.length?system.components:[{label:"",product_code:""}];
  openModal(system?"Edit door system":"Create door system",`<form id="system-form"><div class="field"><label>Door system name</label><input name="name" required value="${escapeHtml(system?.name||"")}" placeholder="e.g. DGU167"></div><div class="field"><label>Description</label><textarea name="description">${escapeHtml(system?.description||"")}</textarea></div><div class="subheading">Components <span class="muted">(add as many as needed)</span></div><div id="component-rows">${components.map(c=>componentRow(c)).join("")}</div><button type="button" class="secondary-btn" id="add-component">＋ Add component</button><div class="form-actions"><button type="button" class="secondary-btn" onclick="closeModal()">Cancel</button><button class="primary-btn">Save door system</button></div></form>`);
  $("#add-component").addEventListener("click",()=>{const holder=$("#component-rows");holder.insertAdjacentHTML("beforeend",componentRow({}));setupComponentPicker(holder.lastElementChild);});
  $("#component-rows").addEventListener("click",e=>{if(e.target.classList.contains("remove-component"))e.target.closest(".component-row").remove();});
  // Each row offers each product name only once, regardless of length or colour variants.
  $("#component-rows").querySelectorAll(".component-row").forEach(setupComponentPicker);
  $("#system-form").addEventListener("submit",async e=>{
    e.preventDefault();const f=new FormData(e.target),rows=[...$("#component-rows").querySelectorAll(".component-row")];
    const components=[];
    for(const row of rows){
      const productCode=row.querySelector("[name=product_code]").value.trim();
      if(!productCode){toast("Every component must have a catalog product selected.");return;}
      components.push({label:row.querySelector("[name=label]").value.trim(),product_code:productCode,category:row.querySelector("[name=product_category]").value});
    }
    try{await api(system?`/systems/${system.id}`:"/systems",{method:system?"PUT":"POST",body:JSON.stringify({name:f.get("name").trim(),description:f.get("description"),components,active:system?.active??true})});closeModal();await refreshAll();renderSystems();toast("Door system saved.");}
    catch(err){toast(err.message);}
  });
}
function setupComponentPicker(row){
  const initial=row.querySelector("[data-initial-code]")?.dataset.initialCode||"";
  const input=row.querySelector(".component-product-search"),hidden=row.querySelector("[name=product_code]");
  const category=row.querySelector("[name=product_category]");
  wireProductAutocomplete(input.id,hidden.id,state.products,p=>{category.value=p.category;},true);
  if(initial){
    const p=state.products.find(x=>x.code===initial&&x.active);
    if(p){input.value=p.code;hidden.value=p.code;category.value=p.category;}
  }
}
function componentRow(c){
  const code=c.product_code || state.products.find(p=>String(p.id)===String(c.product_id))?.code || "";
  const category=c.category || state.products.find(p=>p.code===code)?.category || "";
  const rowId=`component-search-${Math.random().toString(36).slice(2,9)}`;
  return `<div class="component-row"><input name="label" placeholder="Component role / note" value="${escapeHtml(c.label||"")}"><div class="component-product-picker">${searchableProductPicker(`${rowId}-input`,`${rowId}-code`,state.products)}<input type="hidden" name="product_category" value="${escapeHtml(category)}"></div><button type="button" class="small-btn remove-component">×</button><span class="sr-only" data-initial-code="${escapeHtml(code)}"></span></div>`;
}
function renderSystems(){if(!state.dataLoaded){$("#systems-list").innerHTML=`<div class="empty">Loading door systems…</div>`;return;}$("#systems-list").innerHTML=state.systems.length?state.systems.map(s=>`<article class="system-card ${s.active?"":"is-archived"}"><div class="system-card-head"><div><h4>${escapeHtml(s.name)} ${s.active?"":"<span class='status-tag archived'>Archived</span>"}</h4><p>${escapeHtml(s.description||"No description")}</p></div><div class="action-group"><button class="edit-btn" onclick="editSystem(${s.id})">Edit</button>${s.active?`<button class="delete-btn" onclick="deleteSystem(${s.id}, this)">Delete</button>`:`<button class="edit-btn" onclick="restoreSystem(${s.id})">Restore</button>`}</div></div><div class="component-chips">${s.components.map(c=>`<span class="tag">${escapeHtml(c.label||"Component")}${c.product_code?": "+escapeHtml(c.product_code):(c.product_id?": "+escapeHtml(state.products.find(p=>p.id===c.product_id)?.code||"Product"):"")}</span>`).join("")||'<span class="muted">No components defined</span>'}</div></article>`).join(""):`<div class="empty">No door systems defined yet.</div>`;}
window.editSystem=id=>systemForm(state.systems.find(s=>s.id===id));
window.deleteSystem=async (id,button)=>{const s=state.systems.find(x=>x.id===id);if(!s||!confirm(`Delete “${s.name}” from active door systems? It will be archived so existing production orders remain intact.`))return;await runDelete(`system:${id}`,button,async()=>{try{await api(`/systems/${id}`,{method:"DELETE"});await refreshAll();renderSystems();toast("Door system archived.");}catch(e){toast(e.message);}});};
window.restoreSystem=async id=>{const s=state.systems.find(x=>x.id===id);if(!s)return;try{await api(`/systems/${id}`,{method:"PUT",body:JSON.stringify({name:s.name,description:s.description,components:s.components,active:true})});await refreshAll();renderSystems();toast("Door system restored.");}catch(e){toast(e.message);}};

$("#open-order-form").addEventListener("click",()=>orderForm());
function orderForm(order=null){
  const isEditing=Boolean(order);
  const activeSystems=state.systems.filter(s=>s.active);
  if(!activeSystems.length && !isEditing){toast("Create a door system first.");return;}
  if(!activeSystems.length && isEditing && !order.doors.length){toast("Create a door system first.");return;}

  const initialDoors=order?.doors?.length?order.doors:[{label:"",system_id:activeSystems[0]?.id||"",configuration:{}}];
  openModal(isEditing?"Edit production order":"Create production order",`<form id="order-form">
    <div class="form-grid">
      <div class="field"><label>Order number</label><input name="order_number" required maxlength="100" value="${escapeHtml(order?.order_number||"")}" placeholder="e.g. ORD-1001"></div>
      <div class="field"><label>Customer</label><input name="customer" value="${escapeHtml(order?.customer||"")}" placeholder="Customer name"></div>
    </div>
    <div class="field"><label>Order notes</label><textarea name="notes" placeholder="General order notes...">${escapeHtml(order?.notes||"")}</textarea></div>
    <div class="subheading">Individual doors</div><div id="door-rows"></div>
    <button type="button" class="secondary-btn" id="add-door">＋ Add door</button>
    <div class="form-actions"><button type="button" class="secondary-btn" onclick="closeModal()">Cancel</button><button class="primary-btn">${isEditing?"Save changes":"Save order"}</button></div>
  </form>`);

  const doorRowHtml=(door={})=>{
    const selectedId=Number(door.system_id)||"";
    const options=[...activeSystems];
    if(selectedId && !options.some(s=>s.id===selectedId)){
      options.push({id:selectedId,name:door.system_name||`Previously selected system #${selectedId}`,active:false});
    }
    const dimensions=String(door.label||"").match(/^\s*(\d+(?:\.\d+)?)\s*[x×X]\s*(\d+(?:\.\d+)?)\s*$/);
    const config=door.configuration&&typeof door.configuration==="object"?door.configuration:{};
    const readableNotes=config.notes!==undefined?String(config.notes):Object.entries(config).map(([key,value])=>`${key}: ${typeof value==="string"?value:JSON.stringify(value)}`).join("\n");
    return `<div class="door-row">
      <input name="door_width" type="number" min="1" step="any" required aria-label="Door width in millimetres" placeholder="Width (mm)" value="${dimensions?escapeHtml(dimensions[1]):""}">
      <span class="dimension-separator" aria-hidden="true">×</span>
      <input name="door_height" type="number" min="1" step="any" required aria-label="Door height in millimetres" placeholder="Height (mm)" value="${dimensions?escapeHtml(dimensions[2]):""}">
      <select name="system_id" required aria-label="Door system">${options.map(s=>`<option value="${s.id}" ${s.id===selectedId?"selected":""}>${escapeHtml(s.name)}${s.active?"":" (inactive; existing selection)"}</option>`).join("")}</select>
      <button type="button" class="small-btn remove-door" title="Remove door">×</button>
      <textarea class="door-notes" placeholder="Door-specific notes (optional)">${escapeHtml(readableNotes)}</textarea>
    </div>`;
  };
  const holder=$("#door-rows");
  initialDoors.forEach(door=>{
    holder.insertAdjacentHTML("beforeend",doorRowHtml(door));
    holder.lastElementChild._originalConfiguration=door.configuration&&typeof door.configuration==="object"?{...door.configuration}:{};
  });
  $("#add-door").addEventListener("click",()=>{
    holder.insertAdjacentHTML("beforeend",doorRowHtml({system_id:activeSystems[0]?.id||"",configuration:{}}));
    holder.lastElementChild._originalConfiguration={};
  });
  holder.addEventListener("click",e=>{if(e.target.classList.contains("remove-door"))e.target.closest(".door-row").remove();});

  $("#order-form").addEventListener("submit",async e=>{
    e.preventDefault();
    const f=new FormData(e.target),doors=[];
    try{
      for(const row of holder.querySelectorAll(".door-row")){
        const width=Number(row.querySelector("[name=door_width]").value);
        const height=Number(row.querySelector("[name=door_height]").value);
        if(!(width>0)||!(height>0))throw Error("Enter a valid width and height for every door.");
        const systemId=Number(row.querySelector("[name=system_id]").value);
        if(!systemId)throw Error("Select a door system for every door.");
        const config={...(row._originalConfiguration||{}),notes:row.querySelector(".door-notes").value.trim()};
        doors.push({label:`${width}x${height}`,system_id:systemId,configuration:config});
      }
      if(!doors.length)throw Error("Add at least one door to the order.");
    }catch(err){toast(err.message);return;}
    const payload={order_number:String(f.get("order_number")).trim(),customer:f.get("customer"),notes:f.get("notes"),doors};
    try{
      await api(isEditing?`/orders/${order.id}`:"/orders",{method:isEditing?"PUT":"POST",body:JSON.stringify(payload)});
      closeModal();await refreshAll();renderOrders();toast(isEditing?"Production order updated.":"Production order created.");
    }catch(err){toast(err.message);}
  });
}
function renderOrders(){
  if(!state.dataLoaded){$("#orders-list").innerHTML=`<div class="empty">Loading production orders…</div>`;return;}
  $("#orders-list").innerHTML=state.orders.length?state.orders.map(o=>`<article class="order-card">
    <div class="order-card-head"><div><h4>${escapeHtml(o.order_number)}</h4><p>${escapeHtml(o.customer||"No customer specified")} · ${o.doors.length} door(s)</p></div>
      <div class="order-card-actions"><span class="tag">${new Date(o.created_at).toLocaleDateString()}</span><div class="action-group"><button class="edit-btn" onclick="editOrder(${o.id})">Edit</button><button class="delete-btn" onclick="deleteOrder(${o.id}, this)">Delete</button></div></div>
    </div>
    <div class="order-door-list">${o.doors.map(d=>`<div class="tag">${escapeHtml(d.label||d.system_name)} · ${escapeHtml(d.system_name)}</div>`).join("")}</div>
    ${o.notes?`<p>${escapeHtml(o.notes)}</p>`:""}
  </article>`).join(""):`<div class="empty">No production orders registered yet.</div>`;
}
window.editOrder=id=>{const order=state.orders.find(o=>o.id===id);if(order)orderForm(order);};
window.deleteOrder=async (id,button)=>{
  const order=state.orders.find(o=>o.id===id);
  if(!order||!confirm(`Delete production order “${order.order_number}”? This will permanently delete the order and its door entries.`))return;
  await runDelete(`order:${id}`,button,async()=>{try{await api(`/orders/${id}`,{method:"DELETE"});await refreshAll();renderOrders();toast("Production order deleted.");}
  catch(err){toast(err.message);}});
};
async function init(){
  try{await refreshAll();}
  catch(e){
    state.dataLoaded=false;
    renderActiveView();
    toast("Could not load application data. Please refresh and try again.");
    console.error("Initial data loading failed:",e);
  }
}
init();
