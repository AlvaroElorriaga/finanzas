# Finanzas

Mi app de finanzas personales para iPhone e iPad: una web app instalable (PWA) que sustituye a mi Finance Tracker de Notion.

- **Dirección:** https://alvaroelorriaga.github.io/finanzas/
- **Datos:** Firebase Firestore (plan gratuito Spark). Funciona sin conexión y sincroniza sola.
- **Publicación:** cada vez que subo cambios a `main`, GitHub Actions la publica en 1–2 minutos.

## Cómo está organizado el código

| Carpeta / archivo | Qué hace, en sencillo |
|---|---|
| `src/config.ts` | Datos de conexión de mi proyecto de Firebase. |
| `src/firebase.ts` | Conecta con Firebase y activa la copia local para usarla sin conexión. |
| `src/types.ts` | Define cómo es una cuenta, una categoría y un movimiento. Los importes van en **céntimos**. |
| `src/lib/calc.ts` | Todos los cálculos: saldos, ahorro, tasa de ahorro, presupuestos, cuadrar saldo… |
| `src/lib/calc.test.ts` | Pruebas automáticas de esos cálculos (`npm test`). |
| `src/lib/money.ts` | Formatear euros (`1.234,56 €`) y leer lo que escribo (`12,34`). |
| `src/data/store.tsx` | Escucha Firestore y reparte los datos a las pantallas; guarda y borra. |
| `src/data/backup.ts` | Exportar a CSV/JSON e importar copias. |
| `src/components/` | Piezas reutilizables: formulario de movimiento, gráficos, filas, iconos. |
| `src/pages/` | Una pantalla por archivo: Inicio, Movimientos, Presupuestos, Cuentas, Reportes, Ajustes. |
| `src/styles.css` | Colores y diseño (tema oscuro y claro). |
| `.github/workflows/deploy.yml` | Receta que usa GitHub para publicar la app. |

## Cómo funcionan las piezas clave

- **Gasto compartido (Tricount):** si pagas 60 € y tu parte es 15 €, se guarda un gasto de 15 € con `paid = 60 €`. De tu cuenta salen 60 € y la cuenta *Tricount* sube 45 € (te deben). Cuando te pagan, es una transferencia de Tricount a tu banco.
- **Cuadrar saldo:** escribes el saldo real y la app apunta la diferencia: *Intereses* o *Comisiones* en bancos, *Efectivo sin detallar* en efectivo, *Revalorización* en inversión (no cuenta como ingreso).
- **Ahorro del mes:** ingresos − gastos. Las transferencias nunca son gasto. "Apartado" es lo que mandas a cuentas de colchón o inversión.
- **Apple Pay:** el atajo abre `#/nuevo?importe=…&comercio=…&tarjeta=…`. La app recuerda qué tarjeta va con qué cuenta y qué categoría tiene cada comercio.

## Trabajar en local (opcional)

```
npm install
npm run dev     # abre la app en http://localhost:5173/finanzas/
npm test        # pruebas de cálculos
```
