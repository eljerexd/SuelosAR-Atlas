// Botón «Copiar encargo» (fichas del mapa y de bugs). El texto lo arma encargo-model.mjs al pulsar.
// Sin innerHTML. Si el navegador no deja copiar, muestra el texto seleccionado para copiarlo a mano.
export function botonEncargo(armarTexto, clase = "btn") {
  const caja = document.createElement("div");
  caja.className = "encargo";
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = `${clase} encargo__btn`;
  boton.textContent = "Copiar encargo";
  boton.title = "Copia lo que Atlas sabe de esto, para pegarlo en Claude Code";
  const aviso = document.createElement("p");
  aviso.className = "encargo__msg";
  aviso.setAttribute("role", "status");
  boton.addEventListener("click", async () => {
    const texto = armarTexto();
    caja.querySelector("textarea")?.remove();
    try {
      await navigator.clipboard.writeText(texto);
      aviso.textContent = "Copiado. Pegalo en Claude Code.";
    } catch {
      const area = document.createElement("textarea");
      area.className = "encargo__text";
      area.readOnly = true;
      area.value = texto;
      area.setAttribute("aria-label", "Texto del encargo");
      caja.append(area);
      area.select();
      aviso.textContent = "El navegador no dejó copiar. El texto está seleccionado: copialo con Ctrl+C.";
    }
  });
  caja.append(boton, aviso);
  return caja;
}
