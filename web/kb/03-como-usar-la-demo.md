---
title: Cómo usar la demo
subtitle: Recorrido por la página de Covenant, sección por sección
lang: es
file: covenant-03-como-usar-la-demo.pdf
---

## Cómo funciona la demo pública
<!-- keywords: demo, public demo, example vault, read only, who can sign, what can I do, how does the demo work -->

La página de Covenant abre una bóveda de ejemplo que existe de verdad en la red de pruebas de Stellar. Todo lo que ve se lee en vivo de la red: el saldo, dónde está trabajando el dinero, las reglas y el permiso del router.

Cualquier persona puede, sin wallet:

- Ver el saldo y la distribución del dinero.
- Consultar a la red qué pasaría si el bot intentara meter dinero en cada venue.
- Revisar las reglas y el estado del router.
- Abrir los recibos y las transacciones en StellarExpert.

Las acciones que requieren firma (depositar, retirar, cambiar reglas, delegar o revocar) solo las puede hacer la dueña de esa bóveda. Si usted conecta su wallet e intenta una de ellas, la página le explicará que la acción la debe autorizar otra dirección. Esto no es un error: es justamente lo que el contrato protege.

Para hacer todas esas acciones usted mismo, use "Probar sin wallet" (siguiente sección).

## Probar sin wallet
<!-- keywords: try without wallet, test wallet, sandbox, own vault, no wallet, try it, demo actions, probar sin wallet, wallet de prueba, modo simulado, simulation -->

El botón "Probar sin wallet" le permite usar Covenant de punta a punta sin instalar nada. Está en la página de inicio, debajo de los botones principales, y en la ventana de "Conectar wallet".

Al usarlo, la página:

1. Crea una llave de prueba en su navegador.
2. Pide 10,000 XLM de prueba a Friendbot.
3. Despliega una bóveda propia para usted, con el mismo contrato y las mismas reglas de ejemplo.
4. Crea un router de prueba y lo delega por una semana.
5. Abre su bóveda, ya conectada.

Desde ahí puede depositar, retirar, cambiar reglas, delegar un router y revocarlo. Cada acción es una transacción real en la red de pruebas, que puede abrir en StellarExpert. Una franja en la parte superior le recuerda que usa una wallet de prueba e incluye el enlace a su bóveda.

La llave vive solo en esa pestaña y no tiene valor real: al cerrarla, se pierde. Para volver a la bóveda de ejemplo, use "Salir" en la franja superior.

Si Friendbot no responde, la página lo indica y le ofrece reintentar o usar el modo simulado. En el modo simulado todo funciona igual, pero nada se envía a la red.

## Mover el dinero como el bot
<!-- keywords: router, bot, put money to work, money not working, move as the bot, router vs vault, test router, mover como el bot, dinero trabajando, router y boveda -->

La bóveda y el router son cosas distintas. Usted, como dueña, deposita y retira; solo el router puede poner el dinero a trabajar en un venue. Sin router, lo que deposite se queda libre en la bóveda.

En la bóveda de prueba usted también controla el router de prueba:

1. Deposite XLM desde Posición.
2. Vaya a Venues, escriba un monto en "Probar con" y haga clic en "Preguntar".
3. Abra un venue y use "Mover aquí como el bot".

Si el movimiento cumple sus reglas, el dinero se mueve y aparece como "Trabajando" en Posición, con su transacción en StellarExpert. Si rompe una regla, por ejemplo un venue prestado arriba de su techo, el contrato lo rechaza y no se firma nada. Si revoca al router, sus siguientes intentos también se rechazan.

Si su bóveda de prueba no tiene router, la franja superior ofrece "Agregar un router de prueba".

## Navegación general
<!-- keywords: navigation, menu, pages, sections, language, spanish, english, layout -->

La página tiene cuatro secciones, en el menú superior:

- **Inicio:** presentación de Covenant, la explicación de las reglas y los recibos.
- **Posición:** el saldo de la bóveda y dónde está el dinero.
- **Venues:** los lugares donde el dinero puede trabajar y qué diría la red sobre cada uno.
- **Reglas:** las reglas de la bóveda, el campo de reglas y el router.

Arriba a la derecha puede cambiar el idioma entre español e inglés y conectar su wallet. En celular, las secciones están en el menú.

## Inicio
<!-- keywords: home page, landing, hero, live verdict, receipts, carousel, how it works, faq -->

La página de inicio explica Covenant en pocos pasos:

- **Veredicto en vivo:** una tarjeta que muestra una alberca real de Blend, cuánto tiene prestado y si su techo de salida la dejaría entrar. Puede arrastrar el techo para ver cómo cambia el veredicto; es solo una vista previa y no modifica la bóveda.
- **Cómo funciona:** tres pasos: usted escribe las reglas, le da permiso al bot y el contrato rechaza lo que rompa una regla.
- **Las reglas y las dos promesas:** en la promesa del retiro puede tocar las puertas del bot para cerrarlas y ver cómo queda frenado mientras el carril de su retiro sigue libre. En la de revocar puede ver cómo el siguiente intento del bot rebota.
- **Recibos:** transacciones reales en la red. Cada recibo con hash se abre en StellarExpert. Los movimientos rechazados no tienen hash porque nunca llegan a la red.
- **Costo y preguntas frecuentes.**

## Posición
<!-- keywords: position page, balance, total, idle, working, where is the money, details, activity, owner, router address -->

La sección Posición muestra el estado de la bóveda:

- **Total:** todo el dinero de la bóveda, en XLM.
- **Libre:** el dinero que está en la bóveda, sin invertir. Es lo primero que se usa al retirar.
- **Trabajando:** el dinero que está en algún venue generando rendimiento.
- **Dónde está:** la lista de venues con dinero y la parte que sigue libre.
- **Detalles:** la dirección del contrato, la dueña, el activo y el router, con la fecha hasta la que tiene permiso.
- **Actividad:** el historial de lo que usted ha revisado o firmado desde esa página.

También verá las dos promesas: "El retiro siempre funciona" y "Revocar es instantáneo".

## Depositar y retirar
<!-- keywords: deposit, withdraw, add money, take money out, amount, all, quick buttons, how to deposit, how to withdraw -->

Ambas acciones están en la sección Posición y solo las puede firmar la dueña de la bóveda.

**Depositar:**

1. Haga clic en "Depositar".
2. Escriba el monto en XLM, hasta 7 decimales.
3. Confirme y firme en su wallet.

El dinero llega como libre. El bot solo lo moverá dentro de sus reglas.

**Retirar:**

1. Haga clic en "Retirar".
2. Escriba el monto o use los botones rápidos: 25%, 50%, "Solo libre" o "Todo".
3. Confirme y firme en su wallet.

El retiro toma primero lo que está libre y, si falta, lo saca de los venues. Ninguna regla puede bloquear un retiro.

Al terminar, la ventana muestra cada etapa: revisado contra sus reglas, firmado en su wallet y asentado en el ledger, normalmente en unos 5 segundos. El enlace de la transacción abre StellarExpert.

## Venues
<!-- keywords: venues page, pools, probe, ask the network, filter, sort, refused, open, check, would it pass -->

La sección Venues lista todos los lugares donde la bóveda podría poner dinero, con su rendimiento, cuánto tienen prestado y cuánto tiene la bóveda en cada uno. Las etiquetas indican si es una alberca real de Blend o un venue de prueba.

**Probar un movimiento:** escriba un monto en "Probar con" y haga clic en "Preguntar". La página le pregunta a la red, venue por venue, si el bot podría meter ese monto. Nada se firma ni se envía: es una consulta.

Cada venue queda como "Abierto" o "Rechazado". Al abrir uno, verá las razones regla por regla: si está en su lista, si está prestado debajo de su techo, cuánto espacio queda bajo el tope, si hay que esperar y si el permiso del router sigue vigente.

Puede filtrar por "Todos", "Abiertos" o "Rechazados", buscar por nombre y ordenar por rendimiento, porcentaje prestado, dinero en la bóveda o nombre.

## Reglas y campo de reglas
<!-- keywords: rules page, rule field, drag the line, exit ceiling, toggle venue, allowed venues, unsigned changes, undo, review and sign -->

La sección Reglas muestra los límites de la bóveda y permite cambiarlos.

**Campo de reglas.** Es un gráfico donde cada punto es un venue: hacia la derecha, más prestado; hacia arriba, más rendimiento. La línea vertical es su techo de salida.

- Arrastre la línea para mover el techo. Los venues que quedan a la derecha, en la zona rayada, quedan cerrados porque no podría salir de ellos.
- Toque un punto para agregar o quitar ese venue de su lista permitida.
- La lista "Venues permitidos" se actualiza al instante y marca con "entra al firmar" o "sale al firmar" los cambios pendientes.
- "Deshacer" regresa todo a lo que está firmado.
- Nada cambia hasta que haga clic en "Revisar y firmar" y apruebe en su wallet.

Un venue que todavía tiene dinero no se puede quitar de la lista. Primero hay que sacar ese dinero.

## Editar límites y venues
<!-- keywords: edit limits, cap, exit ceiling, minimum gain, cooldown, ledgers, edit venues, review changes, loosen, tighten, editar limites, cambiar reglas, techo de salida, tope por venue, ganancia minima -->

Además del campo de reglas, puede cambiar los valores directamente:

**Editar límites:**

- **Tope por venue (%):** la parte máxima del total que puede estar en un solo venue.
- **Techo de salida (%):** rechaza venues que tengan prestado más de este porcentaje.
- **Ganancia mínima (puntos base):** cuánto debe ganar un cambio de venue para permitirse. 150 equivale a 1.5 puntos porcentuales.
- **Ledgers entre movimientos:** la espera mínima entre un movimiento y otro. 12 ledgers son cerca de un minuto.

**Editar venues:** marque o desmarque los venues permitidos.

Antes de firmar, la página le muestra un resumen de los cambios e indica si la regla queda "más estricta", y el bot puede hacer menos, o "más floja", y el bot puede hacer más. Cuando un cambio afloja las reglas, el botón dice "Aflojar y firmar" para que la decisión sea consciente. Los cambios aplican desde el siguiente movimiento del bot.

## El router: delegar, cambiar y revocar
<!-- keywords: router, bot, delegate, change router, revoke, permission, expiry, how long, keeper -->

El router es la dirección que tiene permiso de mover fondos entre sus venues permitidos. En la sección Reglas verá quién es y hasta cuándo tiene permiso.

**Delegar o cambiar el router:**

1. Haga clic en "Delegar un router" o "Cambiar router".
2. Escriba la dirección del router. Empieza con G o C y tiene 56 caracteres.
3. Elija el plazo: 1 hora, 1 día o 1 semana.
4. Firme en su wallet.

**Revocar:**

1. Haga clic en "Revocar".
2. Confirme en la ventana.
3. Firme en su wallet.

El router pierde el acceso en su siguiente intento. Su dinero se queda donde está y puede delegar otra vez cuando quiera.

El router nunca puede retirar dinero, cambiar una regla ni llegar a un venue que usted no aprobó.

## Qué significan los mensajes de rechazo
<!-- keywords: errors, refused, rejection messages, what does it mean, error codes, why was it rejected -->

Cuando una acción no cumple una regla, la página lo dice en palabras simples y no se firma nada. Los mensajes más comunes:

- **"No está en tu lista."** El venue no está entre los permitidos.
- **"Ese venue está prestado arriba de tu techo de salida."** Tiene prestado más de lo que su regla permite.
- **"Eso pondría más de tu tope en un solo venue."** Se rebasaría el tope por venue.
- **"El movimiento no gana lo suficiente para valer la pena."** La diferencia de rendimiento es menor que la ganancia mínima.
- **"Hubo un movimiento hace muy poco."** Todavía corre la espera entre movimientos.
- **"El plazo del router terminó"** o **"No hay router asignado."** No hay un permiso vigente.
- **"Más de lo que hay libre."** El monto supera el dinero disponible.
- **"Ese venue todavía tiene dinero."** No se puede quitar de la lista hasta sacar ese dinero.
- **"Esos límites no encajan entre sí, o hay un venue repetido."** Algún valor está fuera de rango.
- **"Solo el dueño puede hacer esto"** o **"Solo el router puede mover fondos."** La acción la debe firmar otra dirección.

## Recibos y StellarExpert
<!-- keywords: stellar expert, explorer, transaction, hash, receipt, verify on chain, contract page -->

StellarExpert es un explorador público de la red Stellar. Ahí puede ver cualquier contrato, cuenta o transacción.

- En la sección de recibos de Inicio, cada recibo con hash abre su transacción.
- Después de firmar una acción, la ventana de confirmación incluye el enlace a su transacción.
- En el pie de página, "La bóveda en Stellar Expert" abre el contrato de la bóveda de ejemplo, con su historial y sus saldos.

Si un enlace dice "vista previa · no está en la red", esa acción se simuló y no existe una transacción que abrir.
