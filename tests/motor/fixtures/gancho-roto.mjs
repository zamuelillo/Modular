// Ganchos de un módulo de prueba que falla al publicar sus objetos trazables (Conexiones no debe quedarse vacía).
export async function objetosTrazables() { throw new Error('resumen corrupto'); }
