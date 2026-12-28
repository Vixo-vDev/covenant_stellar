---
title: Qué es Covenant
subtitle: Guía de inicio para personas nuevas en Stellar
lang: es
file: covenant-01-que-es-covenant.pdf
---

## Covenant en una frase
<!-- keywords: what is covenant, overview, summary, idea, purpose, about, introduction -->

Covenant es una bóveda en la red Stellar donde usted decide las reglas para su dinero y un contrato inteligente las hace cumplir. Un asistente automático, llamado router o bot, mueve los fondos para buscar mejores rendimientos, pero no puede salirse de los límites que usted fijó. Si un movimiento rompe una de sus reglas, simplemente no ocurre.

La idea central es separar dos cosas que normalmente van juntas: quién trabaja con su dinero y quién manda sobre él. El bot trabaja. Usted manda.

## El problema que resuelve
<!-- keywords: problem, why, risk, trust, yield, lending pool, cannot withdraw, liquidity -->

En las finanzas descentralizadas hay "albercas" de préstamo que pagan intereses a quien deposita en ellas. Algunas ofrecen rendimientos muy altos, pero eso suele significar que casi todo el dinero depositado ya está prestado. Si usted entra a una alberca que tiene prestado el 99% de su dinero, puede ganar intereses en pantalla y aun así no poder retirar cuando lo necesite.

Delegar la administración a un bot resuelve el trabajo de estar vigilando, pero crea otro riesgo: tener que confiar en que el bot haga lo correcto. Covenant elimina esa confianza. El bot puede ser rápido y automático, y aun así el contrato le impide entrar donde usted no podría salir, concentrar demasiado en un solo lugar o mover fondos fuera de lo que usted aprobó.

## Conceptos básicos
<!-- keywords: glossary, concepts, vault, owner, venue, pool, router, bot, rules, yield, apy, utilisation, lent out, ledger, basis points -->

**Bóveda.** Es su cuenta dentro de Covenant: un contrato en Stellar que guarda su dinero y sus reglas. Solo existe una dueña por bóveda.

**Dueña.** La persona cuya wallet controla la bóveda. Solo ella puede depositar, retirar, cambiar las reglas, delegar un router y revocarlo.

**Venue o alberca.** Un lugar donde el dinero puede trabajar y generar rendimiento, por ejemplo una alberca de préstamo de Blend, un protocolo real de Stellar.

**Rendimiento.** El interés anual que ofrece un venue, expresado como porcentaje.

**Prestado.** Qué parte del dinero de un venue ya está prestada a otras personas. Mientras más alto, menos dinero queda disponible para retirar.

**Router o bot.** Una dirección distinta de la bóveda, a la que la dueña le da permiso de mover fondos entre los venues permitidos, por un tiempo limitado. No puede retirar ni cambiar reglas. Sin router, el dinero depositado se queda libre en la bóveda.

**Ledger.** Cada bloque de la red Stellar. Se cierra uno aproximadamente cada 5 segundos, y algunos plazos de Covenant se miden en ledgers.

**Puntos base.** Una forma precisa de expresar porcentajes pequeños: 100 puntos base equivalen a 1%.

## Las seis reglas
<!-- keywords: six rules, limits, allowlist, cap, concentration, exit ceiling, utilisation, minimum gain, cooldown, expiry, reglas, techo de salida, tope por venue, lista permitida, ganancia minima, espera, vencimiento, que es el techo -->

Cada bóveda tiene seis reglas. El contrato revisa todas en cada movimiento del bot:

1. **Lista permitida.** El bot solo puede usar los venues que usted eligió.
2. **Tope por venue.** Nunca más de cierto porcentaje del total en un solo venue. En la bóveda de ejemplo es 40%.
3. **Techo de salida.** El bot no entra a un venue que tenga prestado más de cierto porcentaje. En la bóveda de ejemplo es 90%. Esta regla protege su capacidad de retirar.
4. **Ganancia mínima.** El bot solo cambia de venue si gana al menos cierta diferencia de rendimiento. En la bóveda de ejemplo es 1.5 puntos porcentuales, para no mover dinero por migajas.
5. **Espera entre movimientos.** Debe pasar un número mínimo de ledgers entre un movimiento y otro. En la bóveda de ejemplo son 12 ledgers, alrededor de un minuto.
6. **Vencimiento.** El permiso del router tiene fecha de término. Al llegar, deja de poder mover fondos.

## Las dos promesas
<!-- keywords: two promises, guarantees, withdraw always works, revoke instant, safety -->

Además de las reglas, Covenant hace dos promesas que el contrato garantiza:

**Su retiro siempre funciona.** Ninguna regla, ningún router y ningún vencimiento pueden bloquear que la dueña retire su dinero. El retiro toma primero lo que está libre en la bóveda y, si hace falta más, lo saca de los venues. La única condición es que el venue tenga dinero disponible para pagar, y para eso existe el techo de salida.

**Revocar es instantáneo.** Cuando la dueña revoca al router, el siguiente intento del bot ya es rechazado. No hay periodo de espera. El dinero se queda donde está y la dueña puede retirarlo o delegar a otro router cuando quiera.

## Qué no es Covenant
<!-- keywords: not a bank, not financial advice, testnet, not audited, experimental, risks, disclaimer -->

Covenant es software experimental que hoy funciona en la red de pruebas de Stellar (testnet). Esto significa:

- Solo se usan fondos de prueba, que no tienen valor monetario.
- El código no ha sido auditado por terceros.
- No es un banco, una casa de bolsa ni un asesor financiero, y nada en Covenant constituye asesoría financiera.
- Los rendimientos vienen de contratos de terceros, como Blend, y pueden cambiar en cualquier momento.

Fue creado para el hackathon Stellar Hacks: Full Orbit, en diciembre de 2026, y se publica con licencia de código abierto MIT.

## Cuánto cuesta
<!-- keywords: cost, fees, price, how much, commission, network fee -->

Covenant no cobra comisiones: ni por uso, ni por rendimiento, ni por retiro. Usted se queda con cada punto de rendimiento.

Lo único que se paga es la tarifa de la red Stellar por cada transacción, que suele ser menor a un centavo de dólar. En testnet esa tarifa se paga con XLM de prueba, que se obtienen gratis.

## Cómo comprobar que todo es real
<!-- keywords: verify, proof, stellar expert, explorer, transaction hash, receipts, open source, code -->

Todo lo que hace Covenant queda registrado en la red Stellar y se puede revisar en StellarExpert, un explorador público de la red. En la página de inicio, la sección de recibos muestra transacciones reales: cada una tiene un identificador, llamado hash, que abre la transacción en StellarExpert.

Los movimientos que el contrato rechaza no tienen hash, porque nunca llegan a la red: la red los revisa antes y los detiene. El código completo es abierto y se puede leer en el repositorio del proyecto en GitHub.
