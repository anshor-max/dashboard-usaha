(() => {
  'use strict';
  const STORAGE_KEY = 'usahaDashboardShopee_v1';
  const DEFAULT_DATA = { businessName: 'Dashboard Usaha', months: {}, products: [], expenses: [] };
  let data = loadData();
  let pendingIncome = null;
  let pendingHpp = null;
  let toastTimer;

  const $ = (id) => document.getElementById(id);
  const money = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);
  const num = (v) => { if (typeof v === 'number') return v; if (v == null || v === '') return 0; const s = String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.'); const n = Number(s); return Number.isFinite(n) ? n : 0; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const monthLabel = (key) => { if (!key) return 'Tidak diketahui'; const [y,m] = key.split('-').map(Number); return new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(y,m-1,1)); };
  const toMonth = (d) => { if (!d) return ''; const m = String(d).match(/^(\d{4})[-/](\d{1,2})/); return m ? `${m[1]}-${String(m[2]).padStart(2,'0')}` : ''; };
  const fmtDate = (d) => { if (!d) return '-'; const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : d; };

  function loadData() {
    try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); return saved && typeof saved === 'object' ? { ...DEFAULT_DATA, ...saved, months: saved.months || {}, products: saved.products || [], expenses: saved.expenses || [] } : structuredClone(DEFAULT_DATA); }
    catch { return structuredClone(DEFAULT_DATA); }
  }
  function saveData() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { toast('Penyimpanan browser penuh. Ekspor cadangan lalu kurangi data lama.'); console.error(e); } }
  function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2800); }
  function activeMonth() { return $('dashboardMonth')?.value || Object.keys(data.months).sort().at(-1) || ''; }
  function currentMonthData() { return data.months[activeMonth()] || null; }
  function expenseForMonth(key) { return data.expenses.filter(e => toMonth(e.date) === key); }
  function productForItem(item) {
    const keys = [item.sku, item.productId, item.productName].filter(Boolean).map(x=>String(x).trim().toLowerCase());
    return data.products.find(p => [p.sku,p.productId,p.name].filter(Boolean).some(v=>keys.includes(String(v).trim().toLowerCase()))) || null;
  }
  function itemHpp(item) { const p=productForItem(item); return p ? Number(p.hppMaterial)||0 : 0; }
  function totalsForMonth(key) {
    const m=data.months[key]; if(!m) return {revenue:0,released:0,shopee:0,hpp:0,other:0,profit:0,items:[],missing:0,estimated:0};
    const items=m.items||[]; let hpp=0, missing=0, estimated=0;
    items.forEach(it=>{ const p=productForItem(it); if(p) hpp += (Number(it.qty)||0)*(Number(p.hppMaterial)||0); else missing++; if(it.qtyEstimated) estimated++; });
    const other=expenseForMonth(key).reduce((s,e)=>s+(Number(e.amount)||0),0);
    const revenue=Number(m.summary?.revenue)||0; const shopee=Number(m.summary?.expenses)||0; const released=Number(m.summary?.released)||0;
    return {revenue,released,shopee,hpp,other,profit:revenue-shopee-hpp-other,items,missing,estimated};
  }
  function availableMonths() { return Object.keys(data.months).sort().reverse(); }
  function fillMonthSelects() {
    const keys=availableMonths();
    ['dashboardMonth','transactionMonth'].forEach(id=>{
      const el=$(id); if(!el)return; const previous=el.value; el.innerHTML=keys.length?keys.map(k=>`<option value="${k}">${esc(monthLabel(k))}</option>`).join(''):'<option value="">Belum ada periode</option>';
      if(keys.includes(previous))el.value=previous; else if(keys.length)el.value=keys[0];
    });
    const exp=$('expenseMonth'); if(exp){const prev=exp.value;exp.innerHTML='<option value="">Semua bulan</option>'+keys.map(k=>`<option value="${k}">${esc(monthLabel(k))}</option>`).join('');if(keys.includes(prev))exp.value=prev;}
  }
  function switchPage(name) {
    document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${name}`));
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===name));
    if(name==='dashboard')renderDashboard(); if(name==='products')renderProducts(); if(name==='transactions')renderTransactions(); if(name==='expenses')renderExpenses(); if(name==='pricing')renderPricingProducts(); if(name==='import')renderImportHistory();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function renderDashboard() {
    const keys=availableMonths(); const key=activeMonth(); const m=data.months[key];
    $('dashboardEmpty').classList.toggle('hidden',!!m); $('dashboardContent').classList.toggle('hidden',!m);
    if(!m){$('dashboardEmpty').classList.remove('hidden');return;}
    const t=totalsForMonth(key); const sum=m.summary||{};
    $('metricRevenue').textContent=money(t.revenue); $('metricReleased').textContent=money(t.released); $('metricHpp').textContent=money(t.hpp); $('metricProfit').textContent=money(t.profit);
    $('metricHppNote').textContent=t.missing?`${t.missing} baris SKU belum ada HPP`:'HPP dari master SKU';
    const costs=sum.costs||{}; const entries=Object.entries(costs).filter(([,v])=>Number(v)>0); const max=Math.max(1,...entries.map(([,v])=>Number(v)));
    $('costBreakdown').innerHTML=entries.length?entries.map(([label,v])=>`<div class="breakdown-row"><span class="breakdown-name">${esc(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(1,Math.round(v/max*100))}%"></div></div><strong class="breakdown-amount">${money(v)}</strong></div>`).join(''):'<p class="muted small">Rincian biaya Shopee belum tersedia.</p>';
    $('operationalTotal').textContent=money(t.other); $('hppTotalBreakdown').textContent=money(t.hpp); $('allCosts').textContent=money(t.shopee+t.hpp+t.other);
    $('profitRevenue').textContent=money(t.revenue); $('profitHpp').textContent='− '+money(t.hpp); $('grossProfit').textContent=money(t.revenue-t.hpp); $('profitShopee').textContent='− '+money(t.shopee); $('profitOther').textContent='− '+money(t.other); $('netProfit').textContent=money(t.profit);
    const margin=t.revenue? (t.profit/t.revenue*100):0; $('profitMargin').textContent=`Margin ${margin.toFixed(1).replace('.',',')}%`;
    $('hppWarning').textContent = t.missing || t.estimated ? `${t.missing} baris belum memiliki master HPP. ${t.estimated} baris masih memakai asumsi Qty 1 dari laporan Penghasilan. Perbaiki HPP dan kuantitas untuk hasil yang lebih akurat.` : 'HPP seluruh baris SKU sudah terhubung. Pastikan kuantitas sesuai laporan pesanan.';
    $('periodLabel').textContent=monthLabel(key); $('importMeta').textContent=`Sumber: ${m.fileName||'Laporan Shopee'} · ${m.orders?.length||0} transaksi · ${m.items?.length||0} baris SKU`;
  }

  function toMatrix(file) { return new Promise((resolve,reject)=>{ if(!window.XLSX){reject(new Error('Library Excel belum termuat. Pastikan internet aktif lalu muat ulang halaman.'));return;} const reader=new FileReader(); reader.onload=e=>{try{const wb=XLSX.read(e.target.result,{type:'array',cellDates:false});const sheets={};wb.SheetNames.forEach(n=>{sheets[n]=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:null,raw:true});});resolve(sheets);}catch(err){reject(err);}};reader.onerror=()=>reject(new Error('File tidak dapat dibaca.'));reader.readAsArrayBuffer(file); }); }
  function norm(s) { return String(s??'').trim().toLowerCase().replace(/\s+/g,' '); }
  function headerIndex(headers, candidates) { const h=headers.map(norm); for(const c of candidates){const i=h.indexOf(norm(c));if(i>=0)return i;} return -1; }
  function findSummaryValue(rows, label) {
    for(const row of rows){if(norm(row[0]).includes(norm(label))){for(let i=row.length-1;i>=0;i--){if(typeof row[i]==='number'&&Number.isFinite(row[i]))return Math.abs(row[i]);const n=num(row[i]);if(n!==0)return Math.abs(n);} }} return 0;
  }
  function parsePeriod(rows) {
    let from='',to=''; rows.forEach(row=>{const first=norm(row[0]);if(first==='dari')from=row[1]||'';if(first==='ke')to=row[1]||'';});
    const d=String(from||to||''); const m=d.match(/(\d{4})[-/](\d{1,2})/); return m?`${m[1]}-${String(m[2]).padStart(2,'0')}`:'';
  }
  function parseIncome(sheets,fileName) {
    const sumSheetName=Object.keys(sheets).find(n=>norm(n)==='summary')||Object.keys(sheets)[0]; const summaryRows=sheets[sumSheetName]||[];
    const period=parsePeriod(summaryRows);
    const summary={revenue:findSummaryValue(summaryRows,'Total Pendapatan'),expenses:findSummaryValue(summaryRows,'Total Pengeluaran'),released:findSummaryValue(summaryRows,'Total yang Dilepas'),costs:{}};
    const cats=['Total Biaya Pengiriman','Biaya Platform','Biaya Gratis Ongkir XTRA','Biaya Layanan','Biaya Promosi','Biaya Lainnya','Pajak'];
    cats.forEach(c=>{const v=findSummaryValue(summaryRows,c);if(v)summary.costs[c.replace('Total ','')]=v;});
    const incomeName=Object.keys(sheets).find(n=>norm(n).startsWith('penghasilan'))||Object.keys(sheets).find(n=>norm(n)!=='summary');
    if(!incomeName)throw new Error('Sheet Penghasilan tidak ditemukan.');
    const rows=sheets[incomeName]||[]; const hi=rows.findIndex(row=>row.some(c=>norm(c)==='lihat berdasarkan'));
    if(hi<0)throw new Error('Header “Lihat berdasarkan” tidak ditemukan. Gunakan laporan Penghasilan Shopee yang asli.');
    const headers=rows[hi];
    const idx={type:headerIndex(headers,['Lihat berdasarkan']),order:headerIndex(headers,['No. Pesanan']),prod:headerIndex(headers,['ID Produk']),name:headerIndex(headers,['Nama Produk']),orderDate:headerIndex(headers,['Waktu Pesanan Dibuat']),releaseDate:headerIndex(headers,['Tanggal Dana Dilepaskan']),income:headerIndex(headers,['Total Penghasilan']),price:headerIndex(headers,['Harga Produk']),refund:headerIndex(headers,['Jumlah Pengembalian Dana ke Pembeli']),sku:headerIndex(headers,['SKU Penjual','SKU','Seller SKU','SKU ID']),qty:headerIndex(headers,['Kuantitas','Jumlah Produk','Jumlah Barang','Qty','Quantity'])};
    if(idx.type<0||idx.order<0)throw new Error('Kolom penting tidak ditemukan (Lihat berdasarkan / No. Pesanan).');
    const orders=[],items=[];
    for(let r=hi+1;r<rows.length;r++){
      const row=rows[r]; const kind=norm(row[idx.type]); if(kind!=='order'&&kind!=='sku')continue;
      const orderId=String(row[idx.order]??'').trim(); if(!orderId)continue;
      const get=i=>i>=0?row[i]:null;
      if(kind==='order'){
        orders.push({orderId,orderDate:String(get(idx.orderDate)||''),releaseDate:String(get(idx.releaseDate)||''),incomeReleased:num(get(idx.income)),productPrice:num(get(idx.price)),refund:num(get(idx.refund))});
      } else {
        const productId=String(get(idx.prod)||'').trim(); const sku=String(get(idx.sku)||productId).trim(); const qtyAvailable=idx.qty>=0?num(get(idx.qty)):0;
        items.push({id:`${orderId}_${productId}_${items.length}`,orderId,productId,sku,productName:String(get(idx.name)||'').trim(),orderDate:String(get(idx.orderDate)||''),releaseDate:String(get(idx.releaseDate)||''),qty:qtyAvailable>0?qtyAvailable:1,qtyEstimated:!(qtyAvailable>0)});
      }
    }
    if(!orders.length)throw new Error('Tidak ada baris Order yang dapat dibaca dari sheet Penghasilan.');
    if(!summary.revenue)summary.revenue=orders.reduce((s,o)=>s+o.productPrice-o.refund,0);
    if(!summary.released)summary.released=orders.reduce((s,o)=>s+o.incomeReleased,0);
    if(!summary.expenses)summary.expenses=Math.max(0,summary.revenue-summary.released);
    const key=period||toMonth(orders[0].releaseDate)||toMonth(orders[0].orderDate);
    if(!key)throw new Error('Periode laporan tidak dapat dikenali.');
    return {key,summary,orders,items,fileName,importedAt:new Date().toISOString()};
  }

  $('incomeFile').addEventListener('change',e=>{const f=e.target.files[0];pendingIncome=null;$('importIncomeBtn').disabled=!f;$('selectedIncomeName').textContent=f?f.name:'Belum ada file dipilih';$('importStatus').textContent='';$('importPreview').classList.add('hidden');if(f){$('importStatus').textContent='File dipilih. Klik Proses & impor laporan.';}});
  $('importIncomeBtn').addEventListener('click',async()=>{if(pendingIncome){commitIncome();return;}const f=$('incomeFile').files[0];if(!f)return;$('importIncomeBtn').disabled=true;$('importStatus').textContent='Membaca file Excel…';try{const sheets=await toMatrix(f);pendingIncome=parseIncome(sheets,f.name);const d=pendingIncome;$('previewDescription').textContent=`${monthLabel(d.key)} · ${f.name}`;$('previewStats').innerHTML=[['Total pendapatan',money(d.summary.revenue)],['Pengeluaran Shopee',money(d.summary.expenses)],['Dana dilepas',money(d.summary.released)],['Baris transaksi / SKU',`${d.orders.length} / ${d.items.length}`]].map(([a,b])=>`<div class="preview-card"><span>${a}</span><strong>${b}</strong></div>`).join('');$('importPreview').classList.remove('hidden');$('importStatus').textContent='File berhasil dibaca. Pastikan periode sudah benar, lalu konfirmasi impor.';$('importStatus').style.color='var(--teal-dark)';$('importIncomeBtn').textContent='Konfirmasi impor';$('importIncomeBtn').disabled=false;}catch(err){$('importStatus').textContent=err.message;$('importIncomeBtn').disabled=false;$('importIncomeBtn').textContent='Proses & impor laporan';}});
  function commitIncome(){if(!pendingIncome)return;const d=pendingIncome;if(data.months[d.key]&&!confirm(`Data ${monthLabel(d.key)} sudah ada. Ganti data lama dengan file ini?`))return;data.months[d.key]=d;saveData();pendingIncome=null;$('incomeFile').value='';$('selectedIncomeName').textContent='Belum ada file dipilih';$('importStatus').textContent=`Berhasil mengimpor ${d.orders.length} transaksi dan ${d.items.length} baris SKU.`;$('importIncomeBtn').textContent='Proses & impor laporan';$('importIncomeBtn').disabled=true;fillMonthSelects();renderImportHistory();renderDashboard();toast('Laporan Shopee berhasil diimpor.');}

  function renderImportHistory(){const body=$('importHistory');const keys=availableMonths();body.innerHTML=keys.length?keys.map(k=>{const m=data.months[k];return `<tr><td><strong>${esc(monthLabel(k))}</strong></td><td>${esc(m.fileName||'-')}</td><td>${m.orders?.length||0}</td><td>${m.items?.length||0}</td><td>${money(m.summary?.released||0)}</td><td><button class="action-link danger" data-delete-month="${k}">Hapus</button></td></tr>`}).join(''):'<tr><td colspan="6" class="empty-cell">Belum ada data impor.</td></tr>';body.querySelectorAll('[data-delete-month]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.deleteMonth;if(confirm(`Hapus laporan ${monthLabel(k)}?`)){delete data.months[k];saveData();fillMonthSelects();renderImportHistory();renderDashboard();renderTransactions();toast('Laporan dihapus.');}}));}

  function resetProductForm(){ $('productForm').reset();$('editProductId').value='';$('productFormTitle').textContent='Input HPP SKU';$('saveProductBtn').textContent='Simpan HPP';$('cancelProductEdit').hidden=true; }
  $('productForm').addEventListener('submit',e=>{e.preventDefault();const editId=$('editProductId').value;const sku=$('productSku').value.trim();const productId=$('productId').value.trim();const name=$('productName').value.trim();const hpp=num($('productHpp').value);if(!sku||hpp<0)return;const existing=data.products.find(p=>p.id===editId)||data.products.find(p=>p.sku.toLowerCase()===sku.toLowerCase());const p={id:existing?.id||`${Date.now()}_${Math.random().toString(16).slice(2)}`,sku,productId,name,hppMaterial:hpp};if(existing){data.products=data.products.map(x=>x.id===existing.id?p:x);}else data.products.push(p);saveData();resetProductForm();renderProducts();renderDashboard();renderTransactions();toast('HPP bahan baku berhasil disimpan.');});
  $('cancelProductEdit').addEventListener('click',resetProductForm);
  function editProduct(id){const p=data.products.find(x=>x.id===id);if(!p)return;$('editProductId').value=p.id;$('productSku').value=p.sku;$('productId').value=p.productId||'';$('productName').value=p.name||'';$('productHpp').value=p.hppMaterial;$('productFormTitle').textContent='Edit HPP SKU';$('saveProductBtn').textContent='Simpan perubahan';$('cancelProductEdit').hidden=false;window.scrollTo({top:0,behavior:'smooth'});}
  function renderProducts(){const q=norm($('productSearch').value);const list=data.products.filter(p=>[p.sku,p.productId,p.name].some(v=>norm(v).includes(q)));$('productCount').textContent=`${data.products.length} SKU tersimpan`;$('productTable').innerHTML=list.length?list.map(p=>`<tr><td><strong>${esc(p.sku)}</strong></td><td>${esc(p.productId||'-')}</td><td class="product-cell">${esc(p.name||'-')}</td><td class="right"><strong>${money(p.hppMaterial)}</strong></td><td><button class="action-link" data-edit-product="${p.id}">Edit</button><button class="action-link danger" data-delete-product="${p.id}">Hapus</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty-cell">Tidak ada data SKU yang cocok.</td></tr>';$('productTable').querySelectorAll('[data-edit-product]').forEach(b=>b.addEventListener('click',()=>editProduct(b.dataset.editProduct)));$('productTable').querySelectorAll('[data-delete-product]').forEach(b=>b.addEventListener('click',()=>{if(confirm('Hapus HPP SKU ini?')){data.products=data.products.filter(p=>p.id!==b.dataset.deleteProduct);saveData();renderProducts();renderDashboard();renderTransactions();}}));}
  $('productSearch').addEventListener('input',renderProducts);
  $('hppFile').addEventListener('change',e=>{pendingHpp=e.target.files[0]||null;$('importHppBtn').disabled=!pendingHpp;$('hppImportStatus').textContent=pendingHpp?`File dipilih: ${pendingHpp.name}`:'';});
  $('importHppBtn').addEventListener('click',async()=>{if(!pendingHpp)return;$('importHppBtn').disabled=true;$('hppImportStatus').textContent='Membaca daftar HPP…';try{const sheets=await toMatrix(pendingHpp);const rows=sheets[Object.keys(sheets)[0]]||[];const headerRow=rows.findIndex(r=>r.some(c=>['sku','id produk','hpp bahan baku','hpp'].includes(norm(c))));if(headerRow<0)throw new Error('Header tidak ditemukan. Gunakan kolom SKU, ID Produk, Nama Produk, HPP Bahan Baku.');const h=rows[headerRow];const iSku=headerIndex(h,['SKU','SKU Penjual','Seller SKU']);const iPid=headerIndex(h,['ID Produk','Product ID']);const iName=headerIndex(h,['Nama Produk','Nama']);const iHpp=headerIndex(h,['HPP Bahan Baku','HPP','HPP Bahan']);if(iHpp<0)throw new Error('Kolom HPP Bahan Baku tidak ditemukan.');let count=0;for(let r=headerRow+1;r<rows.length;r++){const row=rows[r];const sku=String(iSku>=0?row[iSku]||'':'').trim();const productId=String(iPid>=0?row[iPid]||'':'').trim();const name=String(iName>=0?row[iName]||'':'').trim();const hpp=num(row[iHpp]);const key=sku||productId;if(!key||!row[iHpp])continue;const old=data.products.find(p=>p.sku.toLowerCase()===key.toLowerCase()||(productId&&p.productId===productId));if(old){old.sku=sku||old.sku;old.productId=productId||old.productId;old.name=name||old.name;old.hppMaterial=hpp;}else data.products.push({id:`${Date.now()}_${count}_${Math.random().toString(16).slice(2)}`,sku:key,productId,name,hppMaterial:hpp});count++;}saveData();$('hppImportStatus').textContent=`Berhasil memproses ${count} baris HPP.`;$('hppImportStatus').style.color='var(--teal-dark)';pendingHpp=null;$('hppFile').value='';$('importHppBtn').disabled=true;renderProducts();renderDashboard();renderTransactions();renderPricingProducts();toast(`${count} HPP berhasil diimpor.`);}catch(err){$('hppImportStatus').textContent=err.message;$('importHppBtn').disabled=false;}});

  function renderTransactions(){const key=$('transactionMonth').value||activeMonth();const m=data.months[key];if(!m){$('transactionMeta').textContent='Belum ada transaksi.';$('transactionTable').innerHTML='<tr><td colspan="6" class="empty-cell">Impor laporan Shopee terlebih dahulu.</td></tr>';$('transactionQuantityNotice').classList.add('hidden');return;}$('transactionQuantityNotice').classList.toggle('hidden',!m.items.some(i=>i.qtyEstimated));const t=totalsForMonth(key);$('transactionMeta').textContent=`${m.items.length} baris SKU · ${t.missing} belum memiliki HPP · ${t.estimated} kuantitas masih asumsi`;
    const q=norm($('transactionSearch').value);const items=m.items.filter(i=>[i.orderId,i.productId,i.sku,i.productName].some(v=>norm(v).includes(q)));$('transactionTable').innerHTML=items.length?items.map(i=>{const p=productForItem(i);const hpp=p?Number(p.hppMaterial)||0:0;return `<tr><td><strong>${esc(i.orderId)}</strong><div class="muted small">${fmtDate(i.orderDate)}</div></td><td class="product-cell"><strong>${esc(i.productName||i.sku||i.productId)}</strong><span>${esc(i.productId||i.sku||'')}</span></td><td><input class="qty-input" type="number" min="0" step="1" value="${Number(i.qty)||0}" data-item-qty="${esc(i.id)}" title="Ubah jumlah unit" /></td><td>${p?money(hpp):'<span class="muted">Belum diisi</span>'}</td><td><strong>${p?money(hpp*(Number(i.qty)||0)):'-'}</strong></td><td>${p?'<span class="status-pill status-ok">HPP terhubung</span>':'<span class="status-pill status-missing">HPP belum ada</span>'}${i.qtyEstimated?'<div class="muted small">Qty asumsi</div>':''}</td></tr>`}).join(''):'<tr><td colspan="6" class="empty-cell">Tidak ada transaksi yang cocok.</td></tr>';
    $('transactionTable').querySelectorAll('[data-item-qty]').forEach(inp=>inp.addEventListener('change',()=>{const item=m.items.find(x=>x.id===inp.dataset.itemQty);if(item){item.qty=Math.max(0,num(inp.value));item.qtyEstimated=false;saveData();renderTransactions();renderDashboard();}}));}
  $('transactionMonth').addEventListener('change',renderTransactions);$('transactionSearch').addEventListener('input',renderTransactions);$('dashboardMonth').addEventListener('change',()=>{renderDashboard();renderTransactions();renderExpenses();});

  $('expenseDate').value=new Date().toISOString().slice(0,10);
  $('expenseForm').addEventListener('submit',e=>{e.preventDefault();const date=$('expenseDate').value,category=$('expenseCategory').value,description=$('expenseDescription').value.trim(),amount=num($('expenseAmount').value);if(!date||!description||amount<=0)return;data.expenses.push({id:`${Date.now()}_${Math.random().toString(16).slice(2)}`,date,category,description,amount});saveData();$('expenseForm').reset();$('expenseDate').value=new Date().toISOString().slice(0,10);renderExpenses();renderDashboard();toast('Biaya usaha disimpan.');});
  function renderExpenses(){const month=$('expenseMonth').value;const active=activeMonth();const key=month||active;const list=data.expenses.filter(e=>!month||toMonth(e.date)===month).sort((a,b)=>b.date.localeCompare(a.date));const monthList=list.filter(e=>toMonth(e.date)===key);$('expenseMonthTotal').textContent=money(monthList.reduce((s,e)=>s+e.amount,0));$('expenseMonthCount').textContent=`${monthList.length} catatan biaya pada ${monthLabel(key)}`;const cats={};monthList.forEach(e=>cats[e.category]=(cats[e.category]||0)+e.amount);$('expenseCategorySummary').innerHTML=Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="totals-row"><span>${esc(c)}</span><strong>${money(v)}</strong></div>`).join('')||'<p class="muted small">Belum ada catatan.</p>';$('expenseTable').innerHTML=list.length?list.map(e=>`<tr><td>${fmtDate(e.date)}</td><td>${esc(e.category)}</td><td>${esc(e.description)}</td><td class="right"><strong>${money(e.amount)}</strong></td><td><button class="action-link danger" data-delete-expense="${e.id}">Hapus</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty-cell">Belum ada biaya usaha.</td></tr>';$('expenseTable').querySelectorAll('[data-delete-expense]').forEach(b=>b.addEventListener('click',()=>{data.expenses=data.expenses.filter(x=>x.id!==b.dataset.deleteExpense);saveData();renderExpenses();renderDashboard();}));}
  $('expenseMonth').addEventListener('change',renderExpenses);

  function renderPricingProducts(){const sel=$('pricingProduct');if(!sel)return;sel.innerHTML='<option value="">Pilih SKU…</option>'+data.products.map(p=>`<option value="${p.id}">${esc(p.sku)} — ${esc(p.name||'')}</option>`).join('');}
  $('pricingProduct').addEventListener('change',()=>{const p=data.products.find(x=>x.id===$('pricingProduct').value);$('pricingHpp').value=p?.hppMaterial||0;calculatePrice();});
  function calculatePrice(){const hpp=num($('pricingHpp').value),other=num($('pricingOther').value),profit=num($('pricingProfit').value),fees=num($('pricingFee').value)+num($('pricingPromo').value);$('priceHppResult').textContent=money(hpp);$('priceOtherResult').textContent=money(other);$('priceProfitResult').textContent=money(profit);$('priceFeeResult').textContent=`${fees.toLocaleString('id-ID')}%`;$('suggestedPrice').textContent=fees>=100?'Tidak valid':money(Math.ceil((hpp+other+profit)/(1-fees/100)));}
  $('calculatePrice').addEventListener('click',calculatePrice);['pricingHpp','pricingOther','pricingProfit','pricingFee','pricingPromo'].forEach(id=>$(id).addEventListener('input',calculatePrice));

  $('businessForm').addEventListener('submit',e=>{e.preventDefault();data.businessName=$('businessInput').value.trim()||'Dashboard Usaha';saveData();updateBrand();toast('Nama usaha disimpan.');});
  function updateBrand(){$('brandName').textContent=data.businessName||'Dashboard Usaha';$('businessInput').value=data.businessName||'';document.title=(data.businessName||'Dashboard Usaha')+' — Dashboard';}
  function downloadBlob(content,name,type){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);}
  $('exportBackup').addEventListener('click',()=>{downloadBlob(JSON.stringify(data,null,2),`backup-dashboard-usaha-${new Date().toISOString().slice(0,10)}.json`,'application/json');$('backupStatus').textContent='Cadangan data berhasil diunduh.';});
  $('restoreBackup').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const restored=JSON.parse(await f.text());if(!restored||typeof restored!=='object'||!restored.months||!Array.isArray(restored.products)||!Array.isArray(restored.expenses))throw new Error('Struktur file cadangan tidak sesuai.');if(!confirm('Pulihkan cadangan akan mengganti data yang sedang tersimpan. Lanjutkan?'))return;data={...DEFAULT_DATA,...restored};saveData();fillMonthSelects();updateBrand();renderDashboard();renderImportHistory();renderProducts();renderTransactions();renderExpenses();$('backupStatus').textContent='Cadangan berhasil dipulihkan.';toast('Data berhasil dipulihkan.');}catch(err){$('backupStatus').textContent=err.message;}e.target.value='';});

  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.page)));
  document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.goto)));
  document.querySelectorAll('[data-page]').forEach(b=>{if(!b.classList.contains('nav-item'))b.addEventListener('click',()=>switchPage(b.dataset.page));});

  function init(){fillMonthSelects();updateBrand();renderDashboard();renderImportHistory();renderProducts();renderTransactions();renderExpenses();renderPricingProducts();calculatePrice();}
  init();
})();
