const CLAVE = 'viajes_camiones';
let viajes = [];
try { viajes = JSON.parse(localStorage.getItem(CLAVE)) || []; } catch (e) { viajes = []; }

const $ = id => document.getElementById(id);
const val = id => parseFloat($(id).value) || 0;
const crc = v => '₡' + Math.round(v).toLocaleString('es-CR');
const dec = (v, d = 2) => v.toLocaleString('es-CR', { maximumFractionDigits: d });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(viajes)); } catch (e) {}
}

// Cálculos de un viaje
function calcular(v) {
  const km = v.kmFinal - v.kmInicio;
  const gastos = v.combustible + v.salario + v.otros;
  return {
    km,
    gastos,
    rendimiento: v.litros > 0 ? km / v.litros : 0,
    costoKm: km > 0 ? gastos / km : 0,
    ganancia: v.ingreso - gastos
  };
}

function agregar() {
  const v = {
    id: Date.now(),
    fecha: $('fecha').value,
    chofer: $('chofer').value.trim(),
    destino: $('destino').value.trim(),
    kmInicio: val('kmInicio'), kmFinal: val('kmFinal'), litros: val('litros'),
    combustible: val('combustible'), salario: val('salario'),
    otros: val('otros'), ingreso: val('ingreso')
  };

  let error = '';
  if (!v.fecha || !v.chofer || !v.destino) error = 'Completa la fecha, el chofer y el destino.';
  else if (v.kmFinal <= v.kmInicio) error = 'El kilometraje al llegar debe ser mayor al de salida.';
  $('error').textContent = error;
  if (error) return;

  viajes.unshift(v);
  guardar();
  ['chofer', 'destino', 'kmInicio', 'kmFinal', 'litros', 'combustible', 'salario', 'otros', 'ingreso']
    .forEach(id => $(id).value = '');
  render();
}

function borrar(id) {
  if (!confirm('¿Eliminar este viaje?')) return;
  viajes = viajes.filter(v => v.id !== id);
  guardar();
  render();
}

function filtrados() {
  const q = $('buscar').value.toLowerCase().trim();
  return viajes.filter(v => !q || v.chofer.toLowerCase().includes(q) || v.destino.toLowerCase().includes(q));
}

function render() {
  const lista = filtrados();
  const tbody = $('tablaViajes');

  tbody.innerHTML = lista.length ? lista.map(v => {
    const c = calcular(v);
    return `<tr>
      <td>${esc(v.fecha)}</td><td>${esc(v.chofer)}</td><td>${esc(v.destino)}</td>
      <td>${dec(c.km, 0)}</td><td>${dec(v.litros)}</td><td>${dec(c.rendimiento)}</td>
      <td>${crc(c.gastos)}</td><td>${crc(c.costoKm)}</td><td>${crc(v.ingreso)}</td>
      <td class="${c.ganancia >= 0 ? 'pos' : 'neg'}">${crc(c.ganancia)}</td>
      <td><button class="borrar" onclick="borrar(${v.id})" title="Eliminar">🗑</button></td>
    </tr>`;
  }).join('') : '<tr><td colspan="11" class="vacio">Aún no hay viajes registrados.</td></tr>';

  // Resumen (sobre lo que se está viendo)
  let km = 0, litros = 0, gastos = 0, ingreso = 0;
  lista.forEach(v => {
    const c = calcular(v);
    km += c.km; litros += v.litros; gastos += c.gastos; ingreso += v.ingreso;
  });
  const ganancia = ingreso - gastos;
  $('resumen').innerHTML = `
    <div class="dato"><span>Viajes</span><strong>${lista.length}</strong></div>
    <div class="dato"><span>Km recorridos</span><strong>${dec(km, 0)}</strong></div>
    <div class="dato"><span>Rendimiento promedio</span><strong>${litros ? dec(km / litros) : '0'} km/L</strong></div>
    <div class="dato"><span>Gastos totales</span><strong>${crc(gastos)}</strong></div>
    <div class="dato"><span>Ingresos</span><strong>${crc(ingreso)}</strong></div>
    <div class="dato ${ganancia >= 0 ? 'ok' : 'mal'}"><span>Ganancia total</span><strong>${crc(ganancia)}</strong></div>`;
}

function generarPDF() {
  const lista = filtrados();
  if (!lista.length) return alert('No hay viajes para exportar.');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape' });
  // jsPDF no dibuja el símbolo ₡, por eso se usa "CRC"
  const m = v => 'CRC ' + Math.round(v).toLocaleString('en-US');

  doc.setFontSize(16);
  doc.text('Reporte de Viajes', 14, 15);
  doc.setFontSize(10);
  doc.text('Generado: ' + new Date().toLocaleDateString('es-CR'), 14, 22);

  let km = 0, gastos = 0, ingreso = 0;
  const filas = lista.map(v => {
    const c = calcular(v);
    km += c.km; gastos += c.gastos; ingreso += v.ingreso;
    return [v.fecha, v.chofer, v.destino, Math.round(c.km), v.litros, c.rendimiento.toFixed(2),
            m(c.gastos), m(c.costoKm), m(v.ingreso), m(c.ganancia)];
  });

  doc.autoTable({
    startY: 27,
    head: [['Fecha', 'Chofer', 'Destino', 'KM', 'Litros', 'km/L', 'Gastos', 'Costo/km', 'Ingreso', 'Ganancia']],
    body: filas,
    headStyles: { fillColor: [30, 58, 95] },
    styles: { fontSize: 9 }
  });

  const y = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(11);
  doc.text(`Total km: ${Math.round(km)}   |   Gastos: ${m(gastos)}   |   Ingresos: ${m(ingreso)}   |   Ganancia: ${m(ingreso - gastos)}`, 14, y);
  doc.save('reporte-viajes.pdf');
}

function exportarCSV() {
  const lista = filtrados();
  if (!lista.length) return alert('No hay viajes para exportar.');
  const filas = [['Fecha', 'Chofer', 'Destino', 'KM', 'Litros', 'km/L', 'Combustible', 'Salario', 'Otros', 'Gastos', 'Ingreso', 'Ganancia']];
  lista.forEach(v => {
    const c = calcular(v);
    filas.push([v.fecha, v.chofer, v.destino, c.km, v.litros, c.rendimiento.toFixed(2),
                v.combustible, v.salario, v.otros, c.gastos, v.ingreso, c.ganancia]);
  });
  const csv = '\uFEFF' + filas.map(f => f.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'viajes.csv';
  a.click();
}

$('fecha').value = new Date().toISOString().slice(0, 10);
$('btnAgregar').addEventListener('click', agregar);
$('btnPDF').addEventListener('click', generarPDF);
$('btnCSV').addEventListener('click', exportarCSV);
$('buscar').addEventListener('input', render);
render();
