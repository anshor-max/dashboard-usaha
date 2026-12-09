(() => {
  'use strict';
  const STORAGE_KEY = 'bubuStoreDashboard_v1';
  const DEFAULT_DATA = { businessName: 'BUBU STORE ID', months: {}, products: [], expenses: [] };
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
    const m=data.months[key]; if(!m) return {revenue:0,released:0,shopee:0,hpp:0,packing:0,other:0,profit:0,items:[],missing:0,estimated:0};
    const items=m.items||[]; let hpp=0, missing=0, estimated=0;
    items.forEach(it=>{
      if(it.includeInProfit===false) return;
      const qty=Number(it.qty)||0;
      if(it.qtyEstimated || qty<=0) estimated++;
      if(qty<=0) return;
      const p=productForItem(it);
      if(p) hpp += qty*(Number(p.hppMaterial)||0); else missing++;
    });
    const other=expenseForMonth(key).reduce((s,e)=>s+(Number(e.amount)||0),0);
    const revenue=Number(m.summary?.revenue)||0; const shopee=Number(m.summary?.expenses)||0; const released=Number(m.summary?.released)||0; const packing=Number(m.summary?.packing)||0;
    return {revenue,released,shopee,hpp,packing,other,profit:revenue-shopee-hpp-packing-other,items,missing,estimated};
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
    const key=activeMonth(); const m=data.months[key];
    $('dashboardEmpty').classList.toggle('hidden',!!m); $('dashboardContent').classList.toggle('hidden',!m);
    if(!m){$('dashboardEmpty').classList.remove('hidden');return;}
    const t=totalsForMonth(key); const sum=m.summary||{}; const isReconciled=m.format==='bubu-reconciliation';
    $('metricRevenueLabel').textContent=isReconciled?'Total Penghasilan Shopee':'Total Pendapatan';
    $('metricRevenueNote').textContent=isReconciled?'Sesuai nilai Total Penghasilan pada workbook':'Sebelum potongan Shopee';
    $('metricRevenue').textContent=money(t.revenue);
    $('metricReleasedLabel').textContent=isReconciled?'Modal Packing Terdata':'Dana Dilepas Shopee';
    $('metricReleased').textContent=money(isReconciled?t.packing:t.released);
    $('metricReleasedNote').textContent=isReconciled?'Packing terdata pada 71 transaksi; di luar HPP':'Dana bersih yang dicairkan';
    $('metricHpp').textContent=money(t.hpp); $('metricProfit').textContent=money(t.profit);
    $('metricHppNote').textContent=t.missing?`${t.missing} baris dengan penghasilan belum memiliki HPP`:'HPP dari master SKU';
    $('metricProfitNote').textContent=t.missing||t.estimated?'Estimasi sementara — lengkapi HPP dan kuantitas':'Setelah HPP bahan baku dan biaya lain';
    const costs=sum.costs||{}; const entries=Object.entries(costs).filter(([,v])=>Number(v)>0); const max=Math.max(1,...entries.map(([,v])=>Number(v)));
    $('costBreakdown').innerHTML=entries.length?entries.map(([label,v])=>`<div class="breakdown-row"><span class="breakdown-name">${esc(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(1,Math.round(v/max*100))}%"></div></div><strong class="breakdown-amount">${money(v)}</strong></div>`).join(''):(isReconciled?'<p class="muted small">Workbook ini tidak menampilkan rincian potongan platform terpisah. Total Penghasilan digunakan sesuai nilai di file dan tidak dipotong ulang.</p>':'<p class="muted small">Rincian biaya Shopee belum tersedia.</p>');
    $('operationalTotal').textContent=money(t.other); $('hppTotalBreakdown').textContent=money(t.hpp); $('packingTotalBreakdown').textContent=money(t.packing); $('allCosts').textContent=money(t.shopee+t.hpp+t.packing+t.other);
    $('profitRevenueLabel').textContent=isReconciled?'Total Penghasilan':'Total Pendapatan'; $('profitRevenue').textContent=money(t.revenue); $('profitHpp').textContent='− '+money(t.hpp); $('grossProfit').textContent=money(t.revenue-t.hpp);
    $('profitShopeeLabel').textContent=isReconciled?'Biaya Shopee (rincian tidak tersedia)':'(-) Biaya Shopee';
    $('profitShopee').textContent=isReconciled?'Tidak dipotong ulang':'− '+money(t.shopee);
    $('profitPacking').textContent='− '+money(t.packing); $('profitOther').textContent='− '+money(t.other); $('netProfit').textContent=money(t.profit);
    const margin=t.revenue? (t.profit/t.revenue*100):0; $('profitMargin').textContent=`Margin ${margin.toFixed(1).replace('.',',')}%`;
    if(isReconciled){
      const base=`${t.missing} transaksi berpenghasilan belum memiliki HPP bahan baku. ${t.estimated} transaksi memerlukan verifikasi kuantitas.`;
      const ref=sum.referenceProfit?` Workbook sumber mencatat laba Rp${Number(sum.referenceProfit).toLocaleString('id-ID')} pada 71 transaksi yang modalnya bisa dipastikan; angka itu hanya pembanding dari perhitungan modal sebelumnya, bukan laba final toko.`:'';
      const noIncome=sum.noIncomeCount?` ${sum.noIncomeCount} pesanan tanpa Total Penghasilan tidak dimasukkan ke perhitungan laba.`:'';
      const needVerify=sum.verifyModalCount?` ${sum.verifyModalCount} transaksi pada workbook ditandai perlu verifikasi modal/varian.`:'';
      $('hppWarning').textContent=base+noIncome+needVerify+ref+` Modal packing ${money(sum.packing||0)} hanya berasal dari 71 transaksi yang dapat dihitung pada workbook; pesanan lain mungkin belum memiliki data packing. Modal Produk dan Modal Packing sumber hanya referensi; HPP aplikasi tetap mengikuti master HPP bahan baku yang Anda isi.`;
      $('periodLabel').textContent=sum.sourcePeriod||'Periode laporan gabungan';
    } else {
      $('hppWarning').textContent = t.missing || t.estimated ? `${t.missing} baris belum memiliki master HPP. ${t.estimated} baris masih memakai asumsi kuantitas. Perbaiki HPP dan kuantitas untuk hasil yang lebih akurat.` : 'HPP seluruh baris SKU sudah terhubung. Pastikan kuantitas sesuai laporan pesanan.';
      $('periodLabel').textContent=monthLabel(key);
    }
    $('importMeta').textContent=`Sumber: ${m.fileName||'Laporan Shopee'} · ${m.orders?.length||0} transaksi · ${m.items?.length||0} baris rincian`;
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
    return {key,format:'income-report',summary,orders,items,fileName,importedAt:new Date().toISOString()};
  }


  function parseExcelDate(value) {
    if(value===null||value===undefined||value==='') return '';
    if(typeof value==='number' && window.XLSX?.SSF?.parse_date_code){
      const d=XLSX.SSF.parse_date_code(value);
      if(d&&d.y) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
    }
    if(value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0,10);
    const s=String(value).trim();
    const m=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if(m) return `${m[1]}-${String(m[2]).padStart(2,'0')}-${String(m[3]).padStart(2,'0')}`;
    return s;
  }
  function isBubuReconciliation(sheets) {
    const names=Object.keys(sheets).map(norm);
    return names.includes('ringkasan') && names.includes('laporan gabungan') && names.includes('laporan laba bersih');
  }
  function sheetByName(sheets,name) { const key=Object.keys(sheets).find(n=>norm(n)===norm(name)); return key?sheets[key]:[]; }
  function rowMetric(rows,label) {
    const target=norm(label);
    for(const row of rows){
      if(norm(row[0])===target){
        if(row[1]!==null&&row[1]!==undefined&&row[1]!=='') return num(row[1]);
        for(let i=row.length-1;i>=1;i--) if(row[i]!==null&&row[i]!==undefined&&row[i]!=='') return num(row[i]);
      }
    }
    return 0;
  }
  function findDataHeader(rows,required) {
    return rows.findIndex(row=>required.every(h=>row.some(c=>norm(c)===norm(h))));
  }
  function parseBubuReconciliation(sheets,fileName) {
    const summaryRows=sheetByName(sheets,'Ringkasan');
    const profitSummary=sheetByName(sheets,'Ringkasan Laba');
    const combined=sheetByName(sheets,'Laporan Gabungan');
    const laba=sheetByName(sheets,'Laporan Laba Bersih');
    const keciput=sheetByName(sheets,'Keciput Ketan');
    const verifySheet=sheetByName(sheets,'Perlu Verifikasi Modal');
    const patokanSheet=sheetByName(sheets,'Patokan Modal');
    if(!combined.length||!laba.length) throw new Error('Sheet Laporan Gabungan atau Laporan Laba Bersih tidak ditemukan.');
    const hi=findDataHeader(combined,['No. Pesanan','Nama Produk','Total Penghasilan']);
    if(hi<0) throw new Error('Header Laporan Gabungan tidak cocok. Pastikan kolom No. Pesanan, Nama Produk, Jumlah, dan Total Penghasilan tersedia.');
    const ch=combined[hi];
    const ci={username:headerIndex(ch,['Username (Pembeli)']),order:headerIndex(ch,['No. Pesanan']),name:headerIndex(ch,['Nama Produk']),qty:headerIndex(ch,['Jumlah']),date:headerIndex(ch,['Waktu Pesanan Dibuat']),income:headerIndex(ch,['Total Penghasilan']),payment:headerIndex(ch,['Metode Pembayaran Pembeli']),city:headerIndex(ch,['Kota/Kabupaten']),province:headerIndex(ch,['Provinsi'])};
    const lhi=findDataHeader(laba,['No. Pesanan','Kategori Modal','Modal Produk','Modal Packing']);
    const detailMap={};
    if(lhi>=0){
      const lh=laba[lhi]; const li={order:headerIndex(lh,['No. Pesanan']),name:headerIndex(lh,['Nama Produk']),qty:headerIndex(lh,['Jumlah']),date:headerIndex(lh,['Waktu Pesanan Dibuat']),income:headerIndex(lh,['Total Penghasilan']),category:headerIndex(lh,['Kategori Modal']),productCost:headerIndex(lh,['Modal Produk']),packing:headerIndex(lh,['Modal Packing']),profit:headerIndex(lh,['Laba Bersih']),status:headerIndex(lh,['Status Perhitungan'])};
      for(let r=lhi+1;r<laba.length;r++){
        const row=laba[r]; const id=String(row[li.order]??'').trim(); if(!id) continue;
        detailMap[id]={category:li.category>=0?String(row[li.category]??'').trim():'',productCost:li.productCost>=0?num(row[li.productCost]):0,packing:li.packing>=0?num(row[li.packing]):0,profit:li.profit>=0?num(row[li.profit]):0,status:li.status>=0?String(row[li.status]??'').trim():'',qty:li.qty>=0?num(row[li.qty]):0,income:li.income>=0?row[li.income]:null,date:li.date>=0?row[li.date]:null,name:li.name>=0?row[li.name]:''};
      }
    }
    const verifyHeader=findDataHeader(verifySheet,['No. Pesanan','Alasan Belum Dihitung']);
    if(verifyHeader>=0){
      const vh=verifySheet[verifyHeader]; const vi={order:headerIndex(vh,['No. Pesanan']),reason:headerIndex(vh,['Alasan Belum Dihitung'])};
      for(let r=verifyHeader+1;r<verifySheet.length;r++){
        const row=verifySheet[r]; const id=String(row[vi.order]??'').trim(); if(!id) continue;
        const old=detailMap[id]||{}; detailMap[id]={...old,status:String(row[vi.reason]??old.status??'').trim()};
      }
    }
    const patokanHeader=findDataHeader(patokanSheet,['Produk / Varian','Jumlah Minimum','Jumlah Maksimum','Modal Produk per Pcs','Modal Packing per Pesanan']);
    const modalRules=[];
    if(patokanHeader>=0){
      const ph=patokanSheet[patokanHeader]; const pi={product:headerIndex(ph,['Produk / Varian']),min:headerIndex(ph,['Jumlah Minimum']),max:headerIndex(ph,['Jumlah Maksimum']),productCost:headerIndex(ph,['Modal Produk per Pcs']),packing:headerIndex(ph,['Modal Packing per Pesanan']),note:headerIndex(ph,['Catatan'])};
      for(let r=patokanHeader+1;r<patokanSheet.length;r++){
        const row=patokanSheet[r]; const product=String(row[pi.product]??'').trim(); if(!product) continue;
        modalRules.push({product,min:pi.min>=0?num(row[pi.min]):0,max:pi.max>=0?num(row[pi.max]):0,productCost:pi.productCost>=0?num(row[pi.productCost]):0,packing:pi.packing>=0?num(row[pi.packing]):0,note:pi.note>=0?String(row[pi.note]??'').trim():''});
      }
    }
    const keciputHeader=findDataHeader(keciput,['No. Pesanan','Nama Produk','Jumlah']);
    if(keciputHeader>=0){
      const kh=keciput[keciputHeader]; const ki={order:headerIndex(kh,['No. Pesanan']),note:headerIndex(kh,['Catatan']),qty:headerIndex(kh,['Jumlah'])};
      for(let r=keciputHeader+1;r<keciput.length;r++){
        const row=keciput[r]; const id=String(row[ki.order]??'').trim(); if(!id)continue;
        detailMap[id]={...(detailMap[id]||{}),category:'Keciput Ketan (perlu rincian SKU)',packing:0,productCost:0,profit:0,status:ki.note>=0?String(row[ki.note]??'').trim():'Pesanan Keciput dipisahkan; perlu verifikasi SKU',qty:ki.qty>=0?num(row[ki.qty]):0,isKeciput:true};
      }
    }
    const items=[],orders=[];
    for(let r=hi+1;r<combined.length;r++){
      const row=combined[r]; const orderId=String(row[ci.order]??'').trim(); if(!orderId) continue;
      const ref=detailMap[orderId]||{};
      const rawIncome=ci.income>=0?row[ci.income]:null;
      const incomeValue=(rawIncome===null||rawIncome===undefined||rawIncome==='')?(ref.income??null):rawIncome;
      const hasIncome=incomeValue!==null&&incomeValue!==undefined&&incomeValue!=='';
      const rawQty=ci.qty>=0?row[ci.qty]:null;
      const qty=(rawQty!==null&&rawQty!==undefined&&rawQty!=='')?num(rawQty):(Number(ref.qty)||0);
      const productName=String((ci.name>=0?row[ci.name]:null)||ref.name||'').trim();
      const category=String(ref.category||'').trim();
      const sku=category || (ref.isKeciput?'Keciput Ketan':productName);
      const orderDate=parseExcelDate((ci.date>=0?row[ci.date]:null)??ref.date);
      const item={id:`bubu_${orderId}`,orderId,productId:category,sku,productName,orderDate,qty,qtyEstimated:qty<=0,includeInProfit:hasIncome,referenceProductCost:Number(ref.productCost)||0,referencePackingCost:Number(ref.packing)||0,referenceProfit:Number(ref.profit)||0,referenceStatus:ref.status||'',isKeciput:!!ref.isKeciput};
      items.push(item);
      orders.push({orderId,orderDate,incomeReleased:hasIncome?num(incomeValue):0,missingIncome:!hasIncome,qty,productName});
    }
    if(!items.length) throw new Error('Tidak ada baris pesanan yang dapat dibaca dari Laporan Gabungan.');
    const revenue=rowMetric(summaryRows,'Total Penghasilan seluruh data')||rowMetric(profitSummary,'TOTAL PENGHASILAN seluruh data');
    const knownPacking=rowMetric(profitSummary,'Total Modal Packing');
    const knownProductCost=rowMetric(profitSummary,'Total Modal Produk');
    const referenceProfit=rowMetric(profitSummary,'LABA BERSIH YANG BERHASIL DIHITUNG');
    const verifyModalCount=rowMetric(profitSummary,'Transaksi perlu verifikasi modal');
    const countWithIncome=rowMetric(summaryRows,'Jumlah baris dengan penghasilan');
    const noIncomeCount=rowMetric(summaryRows,'Pesanan tanpa data Penghasilan');
    const cancelledCount=rowMetric(summaryRows,'Pesanan batal dikecualikan');
    const matchedCount=rowMetric(summaryRows,'Pesanan cocok dengan data Penghasilan');
    const incomeOnlyCount=rowMetric(summaryRows,'Data Penghasilan tanpa pasangan pesanan');
    const keciputCount=(keciput.length&&keciputHeader>=0)?keciput.slice(keciputHeader+1).filter(r=>r[headerIndex(keciput[keciputHeader],['No. Pesanan'])]).length:0;
    return {
      key:'2026-10',format:'bubu-reconciliation',reportPeriod:'22 September–31 Oktober 2026',
      summary:{revenue,released:revenue,expenses:0,packing:knownPacking,costs:{},sourcePeriod:'22 September–31 Oktober 2026',incomeCount:countWithIncome,noIncomeCount,cancelledCount,matchedCount,incomeOnlyCount,keciputCount,verifyModalCount,totalOrders:items.length,referenceProductCost:knownProductCost,referenceProfit,referenceProfitCount:71,sourceQty:rowMetric(summaryRows,'Total jumlah produk dari pesanan Orders')},
      orders,items,modalRules,fileName,importedAt:new Date().toISOString()
    };
  }
  $('incomeFile').addEventListener('change',e=>{const f=e.target.files[0];pendingIncome=null;$('importIncomeBtn').disabled=!f;$('selectedIncomeName').textContent=f?f.name:'Belum ada file dipilih';$('importStatus').textContent='';$('importPreview').classList.add('hidden');if(f){$('importStatus').textContent='File dipilih. Klik Proses & impor laporan.';}});
  $('importIncomeBtn').addEventListener('click',async()=>{if(pendingIncome){commitIncome();return;}const f=$('incomeFile').files[0];if(!f)return;$('importIncomeBtn').disabled=true;$('importStatus').textContent='Membaca file Excel…';try{const sheets=await toMatrix(f);pendingIncome=isBubuReconciliation(sheets)?parseBubuReconciliation(sheets,f.name):parseIncome(sheets,f.name);const d=pendingIncome;$('previewDescription').textContent=`${d.reportPeriod||monthLabel(d.key)} · ${f.name}`;const preview=d.format==='bubu-reconciliation'?[['Total Penghasilan',money(d.summary.revenue)],['Total pesanan',d.orders.length],['Memiliki penghasilan',d.summary.incomeCount],['Tanpa penghasilan',d.summary.noIncomeCount],['Perlu verifikasi modal',d.summary.verifyModalCount],['Packing terdata',money(d.summary.packing)],['Laba referensi 71 pesanan',money(d.summary.referenceProfit)]]:[['Total pendapatan',money(d.summary.revenue)],['Pengeluaran Shopee',money(d.summary.expenses)],['Dana dilepas',money(d.summary.released)],['Baris transaksi / SKU',`${d.orders.length} / ${d.items.length}`]];$('previewStats').innerHTML=preview.map(([a,b])=>`<div class="preview-card"><span>${a}</span><strong>${b}</strong></div>`).join('');$('importFormatNote').classList.toggle('hidden',d.format!=='bubu-reconciliation');$('importFormatNote').textContent=d.format==='bubu-reconciliation'?`Workbook berhasil dikenali. ${d.summary.matchedCount} pesanan cocok dengan laporan penghasilan, ${d.summary.incomeOnlyCount} catatan penghasilan tidak punya pasangan pesanan, ${d.summary.keciputCount} pesanan Keciput ditandai terpisah, ${d.summary.verifyModalCount} transaksi perlu verifikasi modal, dan ${d.summary.noIncomeCount} pesanan tidak memiliki Total Penghasilan. Catatan penting: Laporan Gabungan berisi satu baris per pesanan dengan nama produk yang dapat digabung, bukan detail SKU variasi satu per satu. Untuk HPP yang benar-benar akurat per SKU pada pesanan multi-produk, gunakan juga ekspor rincian pesanan yang memuat SKU variasi dan Qty. Modal Produk dan Modal Packing di file hanya referensi; HPP bahan baku tetap harus Anda isi per SKU.`:'';$('importPreview').classList.remove('hidden');$('importStatus').textContent='File berhasil dibaca. Periksa angka dan catatan sebelum mengonfirmasi impor.';$('importStatus').style.color='var(--teal-dark)';$('importIncomeBtn').textContent='Konfirmasi impor';$('importIncomeBtn').disabled=false;}catch(err){$('importStatus').textContent=err.message;$('importIncomeBtn').disabled=false;$('importIncomeBtn').textContent='Proses & impor laporan';}});
  function commitIncome(){if(!pendingIncome)return;const d=pendingIncome;if(data.months[d.key]&&!confirm(`Data ${monthLabel(d.key)} sudah ada. Ganti data lama dengan file ini?`))return;data.months[d.key]=d;saveData();pendingIncome=null;$('incomeFile').value='';$('selectedIncomeName').textContent='Belum ada file dipilih';$('importStatus').textContent=`Berhasil mengimpor ${d.orders.length} transaksi dan ${d.items.length} baris SKU.`;$('importIncomeBtn').textContent='Proses & impor laporan';$('importIncomeBtn').disabled=true;fillMonthSelects();renderImportHistory();renderDashboard();toast('Laporan Shopee berhasil diimpor.');}

  function renderModalReference(){
    const m=currentMonthData(); const rules=m?.modalRules||[]; const panel=$('modalReferencePanel');
    if(!panel) return;
    panel.classList.toggle('hidden',!rules.length);
    if(!rules.length) return;
    $('modalReferenceMeta').textContent=`${rules.length} baris patokan dari sheet Patokan Modal. Nilai modal produk dan packing ini hanya referensi workbook, tidak diimpor sebagai HPP bahan baku.`;
    $('modalReferenceTable').innerHTML=rules.map(r=>`<tr><td><strong>${esc(r.product)}</strong></td><td>${Number(r.min)||0}–${Number(r.max)||0}</td><td>${money(r.productCost)}</td><td>${money(r.packing)}</td><td>${esc(r.note||'—')}</td></tr>`).join('');
  }
  function renderImportHistory(){const body=$('importHistory');const keys=availableMonths();body.innerHTML=keys.length?keys.map(k=>{const m=data.months[k];return `<tr><td><strong>${esc(m.reportPeriod||monthLabel(k))}</strong></td><td>${esc(m.fileName||'-')}</td><td>${m.orders?.length||0}</td><td>${m.items?.length||0}</td><td>${money(m.summary?.released||m.summary?.revenue||0)}</td><td><button class="action-link danger" data-delete-month="${k}">Hapus</button></td></tr>`}).join(''):'<tr><td colspan="6" class="empty-cell">Belum ada data impor.</td></tr>';body.querySelectorAll('[data-delete-month]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.deleteMonth;if(confirm(`Hapus laporan ${monthLabel(k)}?`)){delete data.months[k];saveData();fillMonthSelects();renderImportHistory();renderDashboard();renderTransactions();toast('Laporan dihapus.');}}));renderModalReference();}

  function resetProductForm(){ $('productForm').reset();$('editProductId').value='';$('productFormTitle').textContent='Input HPP SKU';$('saveProductBtn').textContent='Simpan HPP';$('cancelProductEdit').hidden=true; }
  $('productForm').addEventListener('submit',e=>{e.preventDefault();const editId=$('editProductId').value;const sku=$('productSku').value.trim();const productId=$('productId').value.trim();const name=$('productName').value.trim();const hpp=num($('productHpp').value);if(!sku||hpp<0)return;const existing=data.products.find(p=>p.id===editId)||data.products.find(p=>p.sku.toLowerCase()===sku.toLowerCase());const p={id:existing?.id||`${Date.now()}_${Math.random().toString(16).slice(2)}`,sku,productId,name,hppMaterial:hpp};if(existing){data.products=data.products.map(x=>x.id===existing.id?p:x);}else data.products.push(p);saveData();resetProductForm();renderProducts();renderDashboard();renderTransactions();toast('HPP bahan baku berhasil disimpan.');});
  $('cancelProductEdit').addEventListener('click',resetProductForm);
  function editProduct(id){const p=data.products.find(x=>x.id===id);if(!p)return;$('editProductId').value=p.id;$('productSku').value=p.sku;$('productId').value=p.productId||'';$('productName').value=p.name||'';$('productHpp').value=p.hppMaterial;$('productFormTitle').textContent='Edit HPP SKU';$('saveProductBtn').textContent='Simpan perubahan';$('cancelProductEdit').hidden=false;window.scrollTo({top:0,behavior:'smooth'});}
  function renderProducts(){const q=norm($('productSearch').value);const list=data.products.filter(p=>[p.sku,p.productId,p.name].some(v=>norm(v).includes(q)));$('productCount').textContent=`${data.products.length} SKU tersimpan`;$('productTable').innerHTML=list.length?list.map(p=>`<tr><td><strong>${esc(p.sku)}</strong></td><td>${esc(p.productId||'-')}</td><td class="product-cell">${esc(p.name||'-')}</td><td class="right"><strong>${money(p.hppMaterial)}</strong></td><td><button class="action-link" data-edit-product="${p.id}">Edit</button><button class="action-link danger" data-delete-product="${p.id}">Hapus</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty-cell">Tidak ada data SKU yang cocok.</td></tr>';$('productTable').querySelectorAll('[data-edit-product]').forEach(b=>b.addEventListener('click',()=>editProduct(b.dataset.editProduct)));$('productTable').querySelectorAll('[data-delete-product]').forEach(b=>b.addEventListener('click',()=>{if(confirm('Hapus HPP SKU ini?')){data.products=data.products.filter(p=>p.id!==b.dataset.deleteProduct);saveData();renderProducts();renderDashboard();renderTransactions();}}));}
  $('productSearch').addEventListener('input',renderProducts);
  $('hppFile').addEventListener('change',e=>{pendingHpp=e.target.files[0]||null;$('importHppBtn').disabled=!pendingHpp;$('hppImportStatus').textContent=pendingHpp?`File dipilih: ${pendingHpp.name}`:'';});
  $('importHppBtn').addEventListener('click',async()=>{if(!pendingHpp)return;$('importHppBtn').disabled=true;$('hppImportStatus').textContent='Membaca daftar HPP…';try{const sheets=await toMatrix(pendingHpp);const rows=sheets[Object.keys(sheets)[0]]||[];const headerRow=rows.findIndex(r=>r.some(c=>['sku','id produk','hpp bahan baku','hpp'].includes(norm(c))));if(headerRow<0)throw new Error('Header tidak ditemukan. Gunakan kolom SKU, ID Produk, Nama Produk, HPP Bahan Baku.');const h=rows[headerRow];const iSku=headerIndex(h,['SKU','SKU Penjual','Seller SKU']);const iPid=headerIndex(h,['ID Produk','ID Produk / Kategori','Product ID']);const iName=headerIndex(h,['Nama Produk','Nama']);const iHpp=headerIndex(h,['HPP Bahan Baku','HPP Bahan Baku (Rp)','HPP','HPP Bahan']);if(iHpp<0)throw new Error('Kolom HPP Bahan Baku tidak ditemukan.');let count=0;for(let r=headerRow+1;r<rows.length;r++){const row=rows[r];const sku=String(iSku>=0?row[iSku]||'':'').trim();const productId=String(iPid>=0?row[iPid]||'':'').trim();const name=String(iName>=0?row[iName]||'':'').trim();const hpp=num(row[iHpp]);const key=sku||productId;if(!key||!row[iHpp])continue;const old=data.products.find(p=>p.sku.toLowerCase()===key.toLowerCase()||(productId&&p.productId===productId));if(old){old.sku=sku||old.sku;old.productId=productId||old.productId;old.name=name||old.name;old.hppMaterial=hpp;}else data.products.push({id:`${Date.now()}_${count}_${Math.random().toString(16).slice(2)}`,sku:key,productId,name,hppMaterial:hpp});count++;}saveData();$('hppImportStatus').textContent=`Berhasil memproses ${count} baris HPP.`;$('hppImportStatus').style.color='var(--teal-dark)';pendingHpp=null;$('hppFile').value='';$('importHppBtn').disabled=true;renderProducts();renderDashboard();renderTransactions();renderPricingProducts();toast(`${count} HPP berhasil diimpor.`);}catch(err){$('hppImportStatus').textContent=err.message;$('importHppBtn').disabled=false;}});

  function renderTransactions(){
    const key=$('transactionMonth').value||activeMonth(); const m=data.months[key];
    if(!m){$('transactionMeta').textContent='Belum ada transaksi.';$('transactionTable').innerHTML='<tr><td colspan="8" class="empty-cell">Impor laporan Shopee terlebih dahulu.</td></tr>';$('transactionQuantityNotice').classList.add('hidden');return;}
    $('transactionQuantityNotice').classList.toggle('hidden',!m.items.some(i=>i.qtyEstimated||i.includeInProfit===false));
    const t=totalsForMonth(key); const excluded=m.items.filter(i=>i.includeInProfit===false).length;
    $('transactionMeta').textContent=`${m.items.length} pesanan · ${t.missing} belum memiliki HPP · ${t.estimated} kuantitas perlu verifikasi · ${excluded} tanpa penghasilan`;
    const q=norm($('transactionSearch').value); const items=m.items.filter(i=>[i.orderId,i.productId,i.sku,i.productName].some(v=>norm(v).includes(q)));
    $('transactionTable').innerHTML=items.length?items.map(i=>{
      const p=productForItem(i); const hpp=p?Number(p.hppMaterial)||0:0; const excluded=i.includeInProfit===false;
      const status=excluded?'<span class="status-pill status-missing">Penghasilan kosong</span>':(i.qtyEstimated?'<span class="status-pill status-missing">Qty perlu verifikasi</span>':(p?'<span class="status-pill status-ok">HPP terhubung</span>':'<span class="status-pill status-missing">HPP belum ada</span>'));
      return `<tr><td><strong>${esc(i.orderId)}</strong><div class="muted small">${fmtDate(i.orderDate)}</div></td><td class="product-cell"><strong>${esc(i.productName||i.sku||i.productId)}</strong><span>${esc(i.productId||i.sku||'')}</span></td><td><input class="qty-input" type="number" min="0" step="1" value="${Number(i.qty)||0}" data-item-qty="${esc(i.id)}" title="Koreksi jumlah unit" /></td><td>${p?money(hpp):'<span class="muted">Belum diisi</span>'}</td><td><strong>${p&&!excluded&&!i.qtyEstimated?money(hpp*(Number(i.qty)||0)):'-'}</strong></td><td>${i.referenceProductCost?money(i.referenceProductCost):'<span class="muted">—</span>'}</td><td>${i.referencePackingCost?money(i.referencePackingCost):'<span class="muted">—</span>'}</td><td>${status}${i.referenceStatus?`<div class="muted small">${esc(i.referenceStatus)}</div>`:''}${i.isKeciput?'<div class="muted small">Keciput dipisahkan</div>':''}</td></tr>`;
    }).join(''):'<tr><td colspan="8" class="empty-cell">Tidak ada transaksi yang cocok.</td></tr>';
    $('transactionTable').querySelectorAll('[data-item-qty]').forEach(inp=>inp.addEventListener('change',()=>{const item=m.items.find(x=>x.id===inp.dataset.itemQty);if(item){item.qty=Math.max(0,num(inp.value));item.qtyEstimated=false;saveData();renderTransactions();renderDashboard();}}));
  }
  $('transactionMonth').addEventListener('change',renderTransactions);$('transactionSearch').addEventListener('input',renderTransactions);$('dashboardMonth').addEventListener('change',()=>{renderDashboard();renderTransactions();renderExpenses();});

  $('expenseDate').value=new Date().toISOString().slice(0,10);
  $('expenseForm').addEventListener('submit',e=>{e.preventDefault();const date=$('expenseDate').value,category=$('expenseCategory').value,description=$('expenseDescription').value.trim(),amount=num($('expenseAmount').value);if(!date||!description||amount<=0)return;data.expenses.push({id:`${Date.now()}_${Math.random().toString(16).slice(2)}`,date,category,description,amount});saveData();$('expenseForm').reset();$('expenseDate').value=new Date().toISOString().slice(0,10);renderExpenses();renderDashboard();toast('Biaya usaha disimpan.');});
  function renderExpenses(){const month=$('expenseMonth').value;const active=activeMonth();const key=month||active;const list=data.expenses.filter(e=>!month||toMonth(e.date)===month).sort((a,b)=>b.date.localeCompare(a.date));const monthList=list.filter(e=>toMonth(e.date)===key);$('expenseMonthTotal').textContent=money(monthList.reduce((s,e)=>s+e.amount,0));$('expenseMonthCount').textContent=`${monthList.length} catatan biaya pada ${monthLabel(key)}`;const cats={};monthList.forEach(e=>cats[e.category]=(cats[e.category]||0)+e.amount);$('expenseCategorySummary').innerHTML=Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="totals-row"><span>${esc(c)}</span><strong>${money(v)}</strong></div>`).join('')||'<p class="muted small">Belum ada catatan.</p>';$('expenseTable').innerHTML=list.length?list.map(e=>`<tr><td>${fmtDate(e.date)}</td><td>${esc(e.category)}</td><td>${esc(e.description)}</td><td class="right"><strong>${money(e.amount)}</strong></td><td><button class="action-link danger" data-delete-expense="${e.id}">Hapus</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty-cell">Belum ada biaya usaha.</td></tr>';$('expenseTable').querySelectorAll('[data-delete-expense]').forEach(b=>b.addEventListener('click',()=>{data.expenses=data.expenses.filter(x=>x.id!==b.dataset.deleteExpense);saveData();renderExpenses();renderDashboard();}));}
  $('expenseMonth').addEventListener('change',renderExpenses);

  function renderPricingProducts(){const sel=$('pricingProduct');if(!sel)return;sel.innerHTML='<option value="">Pilih SKU…</option>'+data.products.map(p=>`<option value="${p.id}">${esc(p.sku)} — ${esc(p.name||'')}</option>`).join('');}
  $('pricingProduct').addEventListener('change',()=>{const p=data.products.find(x=>x.id===$('pricingProduct').value);$('pricingHpp').value=p?.hppMaterial||0;calculatePrice();});
  function calculatePrice(){const hpp=num($('pricingHpp').value),other=num($('pricingOther').value),profit=num($('pricingProfit').value),fees=num($('pricingFee').value)+num($('pricingPromo').value);$('priceHppResult').textContent=money(hpp);$('priceOtherResult').textContent=money(other);$('priceProfitResult').textContent=money(profit);$('priceFeeResult').textContent=`${fees.toLocaleString('id-ID')}%`;$('suggestedPrice').textContent=fees>=100?'Tidak valid':money(Math.ceil((hpp+other+profit)/(1-fees/100)));}
  $('calculatePrice').addEventListener('click',calculatePrice);['pricingHpp','pricingOther','pricingProfit','pricingFee','pricingPromo'].forEach(id=>$(id).addEventListener('input',calculatePrice));

  $('businessForm').addEventListener('submit',e=>{e.preventDefault();data.businessName=$('businessInput').value.trim()||'BUBU STORE ID';saveData();updateBrand();toast('Nama usaha disimpan.');});
  function updateBrand(){$('brandName').textContent=data.businessName||'BUBU STORE ID';$('businessInput').value=data.businessName||'';document.title=(data.businessName||'BUBU STORE ID')+' — Dashboard';}
  function downloadBlob(content,name,type){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);}
  $('exportBackup').addEventListener('click',()=>{downloadBlob(JSON.stringify(data,null,2),`backup-dashboard-usaha-${new Date().toISOString().slice(0,10)}.json`,'application/json');$('backupStatus').textContent='Cadangan data berhasil diunduh.';});
  $('restoreBackup').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const restored=JSON.parse(await f.text());if(!restored||typeof restored!=='object'||!restored.months||!Array.isArray(restored.products)||!Array.isArray(restored.expenses))throw new Error('Struktur file cadangan tidak sesuai.');if(!confirm('Pulihkan cadangan akan mengganti data yang sedang tersimpan. Lanjutkan?'))return;data={...DEFAULT_DATA,...restored};saveData();fillMonthSelects();updateBrand();renderDashboard();renderImportHistory();renderProducts();renderTransactions();renderExpenses();$('backupStatus').textContent='Cadangan berhasil dipulihkan.';toast('Data berhasil dipulihkan.');}catch(err){$('backupStatus').textContent=err.message;}e.target.value='';});

  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.page)));
  document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.goto)));
  document.querySelectorAll('[data-page]').forEach(b=>{if(!b.classList.contains('nav-item'))b.addEventListener('click',()=>switchPage(b.dataset.page));});

  function init(){fillMonthSelects();updateBrand();renderDashboard();renderImportHistory();renderProducts();renderTransactions();renderExpenses();renderPricingProducts();calculatePrice();}
  init();
})();
