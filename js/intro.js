// Presentación de FISGÓN: el ojo cerrado al centro se abre y se desliza a su lugar en el Inicio.
// index.html la activa (clase "intro") solo al cargar la página en el Inicio y si no se pidió reducir animaciones.

const CERRADO = { sup: 41, inf: 41 };  // los dos párpados juntos, como un ojo dormido
const ABIERTO = { sup: 14, inf: 50 };  // misma forma que logoOjo()

const trazo = (sup, inf) => 'M4 32C16 ' + sup + ' 48 ' + sup + ' 60 32C48 ' + inf + ' 16 ' + inf + ' 4 32Z';
const rebote = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);  // se pasa un poco y regresa

export function iniciarIntro(alDesplegar) {
  clearTimeout(window.introSeguro);
  const body = document.body;
  const capa = document.getElementById('intro');
  if (!body.classList.contains('intro')) { if (capa) capa.remove(); return; }

  const ojo = capa.querySelector('.ojo');
  let terminada = false, desplegada = false;
  const eventos = ['pointerdown', 'keydown', 'wheel'];

  const desplegar = () => {
    if (desplegada) return;
    desplegada = true;
    body.classList.remove('intro-espera');
    alDesplegar();
  };
  const terminar = () => {
    if (terminada) return;
    terminada = true;
    eventos.forEach((n) => window.removeEventListener(n, terminar));
    desplegar();
    // La pupila queda mirando hacia donde miraba.
    const iris = document.querySelector('.ojo-hero .ojo-iris');
    const mirada = ojo.querySelector('.ojo-iris').getAttribute('transform');
    if (iris && mirada) iris.setAttribute('transform', mirada);
    body.classList.remove('intro');
    capa.remove();
  };
  // Cualquier clic, tecla o scroll se salta la presentación.
  eventos.forEach((n) => window.addEventListener(n, terminar, { passive: true }));

  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

  const abrir = () => new Promise((listo) => {
    const formas = ojo.querySelectorAll('.ojo-borde, #intro-recorte path');
    ojo.classList.add('abierto');
    let t0 = null;
    const paso = (t) => {
      if (terminada) return listo();
      if (t0 === null) t0 = t;
      const x = Math.min(1, (t - t0) / 700), k = rebote(x);
      const d = trazo(CERRADO.sup + (ABIERTO.sup - CERRADO.sup) * k, CERRADO.inf + (ABIERTO.inf - CERRADO.inf) * k);
      formas.forEach((f) => f.setAttribute('d', d));
      if (x < 1) requestAnimationFrame(paso); else listo();
    };
    requestAnimationFrame(paso);
  });

  const deslizar = async () => {
    const destino = document.querySelector('.ojo-hero');
    if (!destino) return;
    const a = ojo.getBoundingClientRect(), b = destino.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const vuelo = ojo.animate(
      [{ transform: 'none' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + b.width / a.width + ')' }],
      { duration: 1000, easing: 'cubic-bezier(.6, 0, .2, 1.05)', fill: 'forwards' });
    setTimeout(desplegar, 450);  // el resto aparece mientras el ojo se acomoda
    await vuelo.finished;
  };

  (async () => {
    try {
      await pausa(550);
      await abrir();
      await pausa(250);
      if (!terminada) await deslizar();
    } catch (e) { console.error(e); }
    terminar();
  })();
}
