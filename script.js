/* ===== Tema ===== */
(function initTheme(){
  const saved = localStorage.getItem('theme');
  if(saved === 'light') document.body.classList.add('light');
  document.getElementById('theme').textContent = document.body.classList.contains('light') ? '☀️' : '🌙';
})();
document.getElementById('theme').addEventListener('click', ()=>{
  document.body.classList.toggle('light');
  localStorage.setItem('theme', document.body.classList.contains('light') ? 'light' : 'dark');
  document.getElementById('theme').textContent = document.body.classList.contains('light') ? '☀️' : '🌙';
});

/* ===== Sidebar mobile ===== */
document.getElementById('btnAside')?.addEventListener('click', ()=>{
  document.getElementById('aside').classList.toggle('open');
});

/* ===== Helpers ===== */
const fmt = new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' });
const rnd = (min,max)=> Math.round(Math.random()*(max-min)+min);
const rangeDays = (days)=> [...Array(days)].map((_,i)=> { const d=new Date(); d.setDate(d.getDate()-(days-1-i)); return d; });
const debounce = (fn,ms=250)=>{ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms) } };

/* ===== Skeleton off ===== */
function clearSkeletons(){
  document.querySelectorAll('.skeleton').forEach(el=> el.classList.remove('skeleton'));
}

/* ===== Cards e Sparklines ===== */
const cardsEl = document.getElementById('cards');
function renderCards(metrics){
  cardsEl.innerHTML = '';
  const defs = [
    {k:'receita',  label:'Receita',      color:getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()},
    {k:'pedidos',  label:'Pedidos',      color:getComputedStyle(document.documentElement).getPropertyValue('--brand-2').trim()},
    {k:'ticket',   label:'Ticket Médio', color:'#f2c078'},
    {k:'conversao',label:'Conversão',    color:'#ff9090'}
  ];
  defs.forEach(def=>{
    const {k,label,color} = def;
    const deltaClass = metrics[k].delta >= 0 ? 'up' : 'down';
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h4>${label}</h4>
      <div class="kpi">
        <div>
          <b>${metrics[k].value}</b>
          <div class="delta ${deltaClass}">${metrics[k].delta>=0? '▲':'▼'} ${Math.abs(metrics[k].delta)}%</div>
        </div>
        <canvas class="spark" id="spark-${k}"></canvas>
      </div>
    `;
    cardsEl.appendChild(card);

    new Chart(card.querySelector(`#spark-${k}`), {
      type:'line',
      data:{ labels:metrics.labels, datasets:[{data:metrics[k].series, borderColor:color, fill:false, tension:.35}]},
      options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{x:{display:false}, y:{display:false}}}
    });
  });
}

/* ===== Gráficos ===== */
let lineC, barC, pieC, radarC;
function grad(ctx, rgba){
  const g = ctx.createLinearGradient(0,0,0,240);
  g.addColorStop(0, rgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  return g;
}
function renderCharts(series){
  const baseOpts = { responsive:true, plugins:{ legend:{labels:{color:'var(--txt)'}}}, scales:{
    x:{ ticks:{color:'var(--muted)'}, grid:{color:'var(--stroke)'} },
    y:{ ticks:{color:'var(--muted)'}, grid:{color:'var(--stroke)'} }
  }};

  // Line
  const lctx = document.getElementById('lineChart').getContext('2d');
  lineC?.destroy();
  lineC = new Chart(lctx, {
    type:'line',
    data:{ labels:series.labels,
      datasets:[
        { label:'Receita', data:series.revenue, borderColor:'var(--brand)', backgroundColor:grad(lctx,'rgba(124,156,255,.35)'), fill:true, tension:.35 },
        { label:'Pedidos', data:series.orders,  borderColor:'var(--brand-2)', backgroundColor:grad(lctx,'rgba(85,230,165,.28)'),  fill:true, tension:.35 }
      ]
    },
    options: baseOpts
  });

  // Bar
  const bctx = document.getElementById('barChart').getContext('2d');
  barC?.destroy();
  barC = new Chart(bctx, {
    type:'bar',
    data:{ labels:series.labels,
      datasets:[ { label:'Ticket Médio', data:series.ticket, backgroundColor:'var(--brand)'} ]
    },
    options: {...baseOpts}
  });

  // Pie
  const pctx = document.getElementById('pieChart').getContext('2d');
  pieC?.destroy();
  pieC = new Chart(pctx, {
    type:'doughnut',
    data:{ labels:['Orgânico','Anúncios','Social','Referência'],
      datasets:[{ data:series.channels, backgroundColor:['#7c9cff','#55e6a5','#f2c078','#ff9090'] }]
    },
    options:{ responsive:true, plugins:{legend:{position:'bottom',labels:{color:'var(--txt)'}}}}
  });
  // Clique no pizza → filtra tabela
  document.getElementById('pieChart').onclick = (evt)=>{
    const points = pieC.getElementsAtEventForMode(evt, 'nearest', {intersect:true}, true);
    if(!points.length) return;
    const idx = points[0].index;
    const canal = pieC.data.labels[idx].toLowerCase();
    document.getElementById('tsearch').value = canal;
    applyFilters();
  };

  // Radar
  const rctx = document.getElementById('radarChart').getContext('2d');
  radarC?.destroy();
  radarC = new Chart(rctx, {
    type:'radar',
    data:{ labels:['Velocidade','UX','Conversão','Retenção','Suporte'],
      datasets:[{ label:'Índice', data:series.quality, backgroundColor:'rgba(124,156,255,.2)', borderColor:'var(--brand)'}]
    },
    options:{responsive:true, plugins:{legend:{labels:{color:'var(--txt)'}}}, scales:{ r:{ angleLines:{color:'var(--stroke)'}, grid:{color:'var(--stroke)'}, pointLabels:{color:'var(--muted)'}, ticks:{display:false}}}}
  });
}

/* ===== Tabela ===== */
const tBody = document.querySelector('#table tbody');
let tableData = [], filtered = [], page=1, perPage = parseInt(localStorage.getItem('perPage')||'8',10), sortKey='data', sortDir='desc';
document.getElementById('perPage').value = perPage;

function renderTable(){
  const start = (page-1)*perPage, end = start+perPage;
  const slice = filtered.slice(start,end);
  tBody.innerHTML = slice.map(r=>`
    <tr>
      <td>#${r.id}</td>
      <td>${r.cliente}</td>
      <td>${fmt.format(r.valor)}</td>
      <td>${r.canal}</td>
      <td><span class="status ${r.status}">${r.status==='ok'?'Concluído':r.status==='pend'?'Pendente':'Cancelado'}</span></td>
      <td>${new Date(r.data).toLocaleDateString('pt-BR')}</td>
    </tr>
  `).join('');
  document.getElementById('count').textContent = `${filtered.length} registros`;
  const totalPages = Math.max(1, Math.ceil(filtered.length/perPage));
  document.getElementById('pageInfo').textContent = `Página ${page} de ${totalPages}`;
  document.getElementById('prev').disabled = page<=1;
  document.getElementById('next').disabled = page>=totalPages;
  document.getElementById('empty').style.display = filtered.length ? 'none' : '';
}

function sortBy(key){
  if(sortKey===key) sortDir = (sortDir==='asc')?'desc':'asc'; else { sortKey=key; sortDir='asc'; }
  filtered.sort((a,b)=>{
    const va = a[key], vb = b[key];
    if(va<vb) return sortDir==='asc'?-1:1;
    if(va>vb) return sortDir==='asc'?1:-1;
    return 0;
  });
  page=1; renderTable();
}
document.querySelectorAll('th[data-k]').forEach(th=>{
  th.addEventListener('click', ()=> sortBy(th.dataset.k));
});
document.getElementById('prev').addEventListener('click', ()=> { page=Math.max(1,page-1); renderTable(); });
document.getElementById('next').addEventListener('click', ()=> { page=page+1; renderTable(); });
document.getElementById('perPage').addEventListener('change', e=>{
  perPage = parseInt(e.target.value,10);
  localStorage.setItem('perPage', perPage);
  page = 1; renderTable();
});

/* Busca/filtra tabela com debounce */
document.getElementById('tsearch').addEventListener('input', debounce(applyFilters, 250));
document.getElementById('status').addEventListener('change', applyFilters);
function applyFilters(){
  const q = document.getElementById('tsearch').value.toLowerCase();
  const st = document.getElementById('status').value;
  filtered = tableData.filter(r=>{
    const okQ = !q || (r.cliente.toLowerCase().includes(q) || String(r.id).includes(q) || r.canal.toLowerCase().includes(q));
    const okS = !st || r.status===st;
    return okQ && okS;
  });
  page=1; sortBy(sortKey);
}

/* Exporta PNG do gráfico principal */
document.getElementById('dlCharts').addEventListener('click', ()=>{
  const a = document.createElement('a');
  a.download = 'metricas.png';
  a.href = document.getElementById('lineChart').toDataURL('image/png');
  a.click();
});

/* Exporta CSV da tabela */
document.getElementById('export').addEventListener('click', ()=>{
  const header = ['Pedido','Cliente','Valor','Canal','Status','Data'];
  const rows = filtered.map(r=>[
    '#'+r.id, r.cliente, fmt.format(r.valor), r.canal,
    r.status==='ok'?'Concluído':r.status==='pend'?'Pendente':'Cancelado',
    new Date(r.data).toLocaleDateString('pt-BR')
  ]);
  const csv = [header,...rows].map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download='pedidos.csv'; a.click(); URL.revokeObjectURL(a.href);
});

/* ===== Geração de dados demo ===== */
function genData(days=30){
  const labels = rangeDays(days).map(d=> d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'}) );
  const revenue = labels.map(()=> rnd(35,120)*1000);
  const orders  = labels.map(()=> rnd(18,80));
  const ticket  = revenue.map((v,i)=> Math.round(v / Math.max(1,orders[i])));
  const channels= [rnd(25,45), rnd(15,30), rnd(10,25), rnd(5,15)];
  const quality = [rnd(60,95), rnd(60,95), rnd(60,95), rnd(60,95), rnd(60,95)];

  const toPct = (series)=> {
    const first = series[0], last = series.at(-1);
    const pct = Math.round(((last-first)/first)*100);
    return {series, delta:pct};
  }
  const sum = (arr)=> arr.reduce((a,b)=>a+b,0);
  const metrics = {
    labels,
    receita:  { value: fmt.format(sum(revenue)),   ...toPct(revenue) },
    pedidos:  { value: sum(orders),                ...toPct(orders) },
    ticket:   { value: fmt.format(Math.round(ticket.reduce((a,b)=>a+b,0)/ticket.length)), ...toPct(ticket) },
    conversao:{ value: (rnd(2,4)/100).toLocaleString('pt-BR',{style:'percent', minimumFractionDigits:2}), ...toPct(orders.map((v,i)=> v/(rnd(900,1200))) ) }
  };

  const nomes = ['Ana','Bruno','Camila','Diego','Eduarda','Felipe','Guilherme','Helena','Igor','Júlia','Kauã','Larissa','Marina','Nina','Otávio','Paula','Quésia','Rafa','Sofia','Tiago','Ursula','Vitor','Wesley','Yara','Zeca'];
  const canais = ['Orgânico','Anúncios','Social','Referência'];
  const sts = ['ok','pend','fail'];
  const rows = Array.from({length:64}, (_,i)=>({
    id: 1001+i,
    cliente: nomes[rnd(0,nomes.length-1)]+' '+['Silva','Souza','Pereira','Lima','Gomes','Almeida'][rnd(0,5)],
    valor: rnd(80,250)*10,
    canal: canais[rnd(0,canais.length-1)],
    status: sts[rnd(0,sts.length-1)],
    data: new Date(new Date().setDate(new Date().getDate()-rnd(0,days)))
  }));

  return { metrics, series:{ labels, revenue, orders, ticket, channels, quality }, rows };
}

/* ===== Períodos ===== */
function applyRange(val){
  const now = new Date();
  const label = document.getElementById('periodLabel');
  let days = 30;
  if(val==='mtd'){
    const d0 = new Date(now.getFullYear(), now.getMonth(), 1);
    days = Math.max(1, Math.round((now-d0)/86400000)+1);
    label.textContent = `Mês atual (${days} dias)`;
  } else if(val==='30'){
    days = 30; label.textContent = 'Últimos 30 dias';
  } else if(val==='ytd'){
    const d0 = new Date(now.getFullYear(),0,1);
    days = Math.max(1, Math.round((now-d0)/86400000)+1);
    label.textContent = `YTD (${days} dias)`;
  } else { // custom
    const from = document.getElementById('from').value;
    const to   = document.getElementById('to').value;
    if(from && to){
      const d1 = new Date(from), d2 = new Date(to);
      days = Math.max(1, Math.round((d2-d1)/86400000)+1);
      label.textContent = `Período custom (${from} a ${to})`;
    } else {
      days = 30; label.textContent = 'Últimos 30 dias';
    }
  }
  const data = genData(days);

  renderCards(data.metrics);
  renderCharts(data.series);
  clearSkeletons();

  tableData = data.rows;
  filtered = [...tableData];
  sortKey='data'; sortDir='desc';
  filtered.sort((a,b)=> b.data - a.data);
  page=1; renderTable();
}

/* Range UI */
const rangeSel = document.getElementById('range');
const fromEl = document.getElementById('from');
const toEl   = document.getElementById('to');
rangeSel.addEventListener('change', ()=>{
  const v = rangeSel.value;
  const show = (v==='custom');
  fromEl.style.display = toEl.style.display = show ? '' : 'none';
  if(!show) applyRange(v);
});
[fromEl, toEl].forEach(el=> el.addEventListener('change', ()=> applyRange('custom')));

/* Busca global (debounced) */
document.getElementById('q').addEventListener('input', debounce(e=>{
  const q = e.target.value.toLowerCase();
  document.getElementById('tsearch').value = q;
  applyFilters();
}, 250));

/* Botão gerar dados com micro UX */
const genBtn = document.getElementById('generate');
genBtn.addEventListener('click', ()=>{
  genBtn.disabled = true; genBtn.textContent = 'Gerando…';
  setTimeout(()=>{ applyRange(rangeSel.value); genBtn.disabled=false; genBtn.textContent='Gerar dados'; }, 300);
});

/* Init */
applyRange('30');
