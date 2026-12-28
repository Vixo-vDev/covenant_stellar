---
title: Preguntas frecuentes
subtitle: Respuestas breves a las dudas más comunes
lang: es
file: covenant-04-preguntas-frecuentes.pdf
---

## ¿El bot puede robar mi dinero?
<!-- keywords: can the bot steal, theft, safe, trust the bot, router steal, security -->

No. El bot solo puede mover fondos entre los venues que usted aprobó y dentro de sus reglas. No puede retirar dinero, no puede enviarlo a otra dirección y no puede cambiar las reglas. El contrato rechaza cualquier intento fuera de esos límites, y esos intentos rechazados ni siquiera llegan a la red.

## ¿Qué pasa si Covenant desaparece?
<!-- keywords: what if covenant disappears, shut down, company gone, dependency, offline website -->

Su dinero no depende de la página ni de las personas que la crearon. La bóveda es un contrato en la red Stellar, y retirar es una llamada directa a ese contrato. Aunque la página dejara de existir, la dueña podría retirar sus fondos con cualquier herramienta compatible con Stellar.

## ¿Por qué rechaza una alberca que paga más de 1,000%?
<!-- keywords: high apy, why refuse high yield, 1400%, high rate rejected, too good to be true -->

Porque un rendimiento muy alto suele significar que casi todo el dinero de esa alberca ya está prestado. Si una alberca tiene prestado el 99%, usted podría entrar pero no podría salir cuando lo necesite. El techo de salida existe para eso: el bot no entra donde usted quedaría atrapado, aunque el rendimiento se vea atractivo.

## ¿Puedo retirar en cualquier momento?
<!-- keywords: withdraw any time, can I withdraw, locked, lockup, withdrawal blocked -->

Sí. Ninguna regla, ningún router y ningún vencimiento pueden bloquear un retiro de la dueña. El retiro usa primero el dinero libre y luego lo saca de los venues. La única condición práctica es que el venue tenga dinero disponible para pagar. Por eso el techo de salida evita que el bot entre a venues con demasiado dinero prestado.

## ¿Qué pasa cuando revoco al router?
<!-- keywords: revoke, what happens when I revoke, stop the bot, cancel permission -->

El router pierde el permiso de inmediato: su siguiente intento ya es rechazado. Su dinero se queda donde está, ya sea libre o en algún venue. Puede retirarlo cuando quiera o delegar a otro router más adelante.

## ¿Necesito una wallet para usar la página?
<!-- keywords: do I need a wallet, without wallet, browse without wallet, view only -->

No para mirar. Puede ver la bóveda, consultar los venues y revisar los recibos sin conectar nada. Para hacer acciones sin instalar nada, use "Probar sin wallet", que le crea una wallet de prueba y su propia bóveda. Si prefiere usar una wallet propia, la guía "Crear y preparar su wallet" explica el proceso paso a paso.

## ¿Por qué no puedo firmar en la bóveda de ejemplo?
<!-- keywords: cannot sign, example vault, not authorised, must be authorised by, other address, demo vault owner -->

Porque la bóveda de ejemplo pertenece a la cuenta del proyecto, y el contrato solo permite que su dueña deposite, retire o cambie reglas. Si otra wallet lo intenta, la página explica que la acción debe autorizarla otra dirección. Es la protección del contrato funcionando: nadie más que la dueña puede mover o cambiar su bóveda.

Para probar esas acciones, use "Probar sin wallet": la página le crea una wallet de prueba y una bóveda propia en la red de pruebas, sin instalar nada.

## ¿El dinero es real?
<!-- keywords: real money, testnet, test money, value, mainnet, worth -->

No. Covenant funciona hoy en la red de pruebas de Stellar, donde los XLM no tienen valor monetario y se obtienen gratis. Es un entorno para probar el funcionamiento sin riesgo.

## ¿Covenant está auditado?
<!-- keywords: audit, audited, security review, is it safe, risks -->

No. El código no ha sido auditado por terceros. Está cubierto por pruebas automáticas, incluidos ataques simulados que el contrato debe rechazar, pero eso no sustituye una auditoría. Por eso solo se usa con fondos de prueba.

## ¿Cuánto cobra Covenant?
<!-- keywords: fees, cost, commission, how much does it cost, charges -->

Nada. Covenant no cobra comisión de uso, de rendimiento ni de retiro. La única tarifa es la de la red Stellar por cada transacción, normalmente menor a un centavo de dólar, y en Testnet se paga con XLM de prueba.

## ¿Qué es Blend?
<!-- keywords: blend, blend protocol, lending pool, what is blend, real pool -->

Blend es un protocolo de préstamos en la red Stellar. Las personas depositan en sus albercas y reciben intereses de quienes piden prestado. Covenant se conecta a la alberca real de XLM de Blend en la red de pruebas, y la página muestra su rendimiento y cuánto tiene prestado, leídos en vivo.

## ¿Por qué solo aparece la alberca de XLM de Blend?
<!-- keywords: why only xlm pool, usdc, weth, wbtc, other assets, other pools, blend reserves, different asset -->

Porque la bóveda guarda XLM. Blend también tiene albercas de USDC, wETH y wBTC, pero prestan otros activos: no podrían recibir los XLM de la bóveda. Por eso no están en su lista permitida. Covenant sí lee sus tasas para sus estudios del mercado, pero el bot nunca intentaría usarlas.

## ¿Qué son los venues de prueba?
<!-- keywords: test venues, mock venue, fake pool, test pool, why test venues -->

Además de la alberca real de XLM de Blend, la bóveda de ejemplo incluye venues de prueba creados por el proyecto. Sirven para demostrar las reglas en todos sus casos, porque se puede ajustar su rendimiento y su nivel de préstamo. No generan rendimiento real. En la página están marcados como "Prueba".

## ¿Es asesoría financiera?
<!-- keywords: financial advice, investment advice, should I invest, recommendation -->

No. Covenant es software experimental en una red de pruebas. Nada en la página, en esta documentación ni en el asistente constituye asesoría financiera o de inversión.

## ¿Cómo puedo comprobar que todo funciona?
<!-- keywords: verify, prove, check it works, evidence, stellar expert, transactions, code -->

Cada movimiento firmado queda en la red Stellar y se puede revisar en StellarExpert desde los recibos de la página de inicio. Los rechazos se comprueban con la sección Venues, que consulta a la red en vivo. El código completo es abierto y se puede leer en GitHub.

## ¿Qué hago si algo no carga?
<!-- keywords: not loading, error reading vault, page broken, testnet down, retry -->

Si la página muestra "No pudimos leer la bóveda", use "Reintentar". La red de pruebas de Stellar puede tener interrupciones breves. Si el problema sigue, es posible que la red de pruebas se haya reiniciado, algo que ocurre algunas veces al año y que borra los contratos desplegados.
