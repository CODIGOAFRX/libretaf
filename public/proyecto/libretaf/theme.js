// Aplica el tema guardado antes de pintar, para que no destelle el que no es.
// Va en un archivo aparte (no en línea) porque la CSP solo deja scripts propios.
try {
    document.querySelector('meta[name="color-scheme"]').content = localStorage.getItem('libretaf-scheme') || 'light dark';
} catch {
    // Sin localStorage la página sigue al sistema.
}
