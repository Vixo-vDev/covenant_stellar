---
title: Crear y preparar su wallet
subtitle: Paso a paso para conectarse a Covenant en la red de pruebas
lang: es
file: covenant-02-crear-tu-wallet.pdf
---

## Qué es una wallet y para qué la necesita
<!-- keywords: wallet, what is a wallet, why do I need, sign, signature, keys, account -->

Una wallet es una aplicación que guarda las llaves de su cuenta en Stellar y le permite firmar transacciones. Firmar equivale a dar su autorización: nada se mueve desde su cuenta sin su firma.

En Covenant, la wallet solo hace falta para actuar: depositar, retirar, cambiar reglas, delegar un router o revocarlo. Para mirar la bóveda, consultar los venues o revisar los recibos no se necesita ninguna wallet. Y para probar las acciones sin instalar nada, existe el botón "Probar sin wallet", descrito en la guía "Cómo usar la demo".

Covenant nunca le pedirá su llave secreta ni su frase de recuperación. Cada acción abre su wallet para que usted lea y apruebe lo que va a firmar. Si algún sitio le pide su frase de recuperación, ciérrelo.

## Qué wallet usar
<!-- keywords: which wallet, recommended wallet, varial, freighter, xbull, lobstr, rabet, hana, albedo, supported wallets -->

Recomendamos **Varial**, la wallet oficial de la Fundación Stellar. Varial es el nuevo nombre de **Freighter**: es la misma extensión con otro nombre. En el selector de wallets de Covenant puede aparecer todavía como "Freighter".

Covenant también es compatible con otras wallets de Stellar, como xBull, LOBSTR, Rabet, Hana, Klever, Albedo y HOT Wallet. Esta guía describe los pasos con Varial porque es la más sencilla para empezar.

Varial se instala como extensión del navegador. Funciona en Chrome, Brave, Edge y otros navegadores basados en Chromium, así como en Firefox.

## Paso 1: instalar Varial
<!-- keywords: install, download, extension, chrome web store, add to browser, step 1 -->

1. Abra la tienda de extensiones de su navegador (en Chrome, la Chrome Web Store) y busque "Varial".
2. Verifique que la publique la Fundación Stellar (Stellar Development Foundation) antes de instalar. Desconfíe de copias con nombres parecidos.
3. Haga clic en "Agregar" o "Instalar" y confirme.
4. Fije la extensión en la barra del navegador, con el ícono de pieza de rompecabezas, para tenerla a la mano.

Importante: si tenía Covenant abierto mientras instalaba la extensión, recargue la página. Una extensión solo se comunica con las páginas que se abren después de instalarla.

## Paso 2: crear su cuenta y guardar la frase de recuperación
<!-- keywords: create account, new wallet, recovery phrase, seed phrase, mnemonic, password, backup, step 2 -->

1. Abra Varial y elija crear una wallet nueva.
2. Defina una contraseña. Esta contraseña solo desbloquea la extensión en su computadora.
3. Varial le mostrará una frase de recuperación de 12 palabras. Escríbala en papel, en orden, y guárdela en un lugar seguro.
4. Confirme la frase cuando Varial se lo pida.

La frase de recuperación es la llave maestra de su cuenta. Quien la tenga controla sus fondos. No la comparta con nadie, no la guarde en capturas de pantalla ni la escriba en ningún sitio web. Covenant nunca se la pedirá.

Si ya tiene una cuenta de Stellar, puede importarla con su frase de recuperación en lugar de crear una nueva.

## Paso 3: cambiar a la red de pruebas (Testnet)
<!-- keywords: testnet, switch network, change network, test net, mainnet, network settings, step 3 -->

Covenant funciona hoy en la red de pruebas de Stellar, llamada Testnet. Su wallet debe estar en esa misma red.

1. Abra Varial.
2. Haga clic en el nombre de su cuenta, arriba a la izquierda.
3. Abra la configuración con el ícono de engrane.
4. Entre a "Network" (Red).
5. En "Current Network", elija "Test Net".

Si Varial le muestra un mensaje como "Activate your wallet, add at least 2 XLM", todavía está en la red principal, donde se usa dinero real. Cambie a Test Net antes de continuar.

## Paso 4: obtener XLM de prueba
<!-- keywords: test xlm, friendbot, fund account, faucet, free xlm, activate account, step 4 -->

En Testnet, las cuentas se activan con XLM de prueba, que no tienen valor y se obtienen gratis de un servicio llamado Friendbot.

Opción A, desde Varial: al cambiar a Test Net, si su cuenta todavía no existe en esa red, Varial le ofrece activarla con Friendbot. Acepte y en unos segundos tendrá 10,000 XLM de prueba.

Opción B, desde el navegador:

1. Copie su dirección desde Varial. Es un texto largo que empieza con la letra G.
2. Abra esta dirección, reemplazando el final por la suya: `https://friendbot.stellar.org/?addr=SU_DIRECCION`
3. Cuando la página termine de cargar, vuelva a Varial: debería ver 10,000 XLM.

Friendbot tiene un límite de solicitudes. Si falla, espere unos minutos e intente de nuevo.

## Paso 5: conectar su wallet a Covenant
<!-- keywords: connect wallet, connect, sign in, link wallet, choose wallet, step 5 -->

1. Abra Covenant y haga clic en "Conectar wallet", en la parte superior.
2. Lea la ventana de seguridad y haga clic en "Elegir wallet".
3. En el selector, elija "Freighter" (es Varial) o la wallet que haya instalado.
4. Su wallet se abrirá y le pedirá permiso para compartir su dirección con Covenant. Acepte.

Al conectarse, verá su dirección abreviada en la parte superior de la página. Para desconectarse, use el botón "Desconectar". Conectarse no mueve fondos ni firma nada; solo le dice a la página cuál es su cuenta.

## Problemas comunes al conectar
<!-- keywords: troubleshooting, not available, wallet not detected, no wallet, error, did not answer, problems connecting -->

**"No hay una wallet de Stellar lista en este navegador."** La página no encontró ninguna extensión de wallet. Instale Varial, recargue la página y vuelva a intentar.

**La wallet aparece como "Not available" en el selector.** La extensión no está instalada o la página se abrió antes de instalarla. Recargue la página.

**"La wallet no respondió."** La wallet está bloqueada o se cerró la ventana de aprobación. Desbloquee la extensión con su contraseña e intente de nuevo.

**La firma falla aunque estoy conectado.** Revise que su wallet esté en Test Net y que su cuenta tenga XLM de prueba.

**Un aviso de que la llamada debe autorizarla otra dirección** (en inglés, "This call must be authorised by…"). La acción solo la puede firmar la dueña de esa bóveda. Consulte la guía "Cómo usar la demo" para saber qué puede hacer en la bóveda de ejemplo.

## Buenas prácticas de seguridad
<!-- keywords: security, safety, phishing, scam, protect, keys, best practices -->

- Nunca comparta su frase de recuperación ni su llave secreta. Ningún servicio legítimo se las pedirá.
- Antes de firmar, lea lo que su wallet le muestra: qué contrato, qué acción y qué monto.
- Use una cuenta exclusiva para pruebas cuando trabaje en Testnet.
- Instale wallets solo desde la tienda oficial de su navegador y verifique quién las publica.
- Si algo le parece extraño, cancele la firma. Rechazar una firma nunca le cuesta nada.
