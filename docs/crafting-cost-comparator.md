# Crafting Cost Calculator & Comparator — informe de continuidad

Fecha: 2026-12-19. Estado: diseño exploratorio; no implementación.

## Objetivo y alcance
Calculadora de costes esperados de crafting de Path of Exile 2 y comparador de métodos que alcanzan un mismo objetivo. Dado un estado inicial, modificadores objetivo, reglas, pesos y precios, determinar el coste esperado y, cuando proceda, la acción óptima por estado. No incluir valoración comercial, precios de venta, márgenes, beneficio por hora, valoración del tiempo ni recomendaciones comerciales. El usuario interpreta los resultados.

## Separación de datos y cálculo
- Crafting Data (nombre provisional): datos relativamente estáticos/versionados por parche: pools, pesos, tiers, grupos excluyentes, restricciones, rareza y reglas de currencies.
- Market Data (nombre provisional): precios dinámicos de currencies, expresados en una unidad común (preferentemente Chaos). Precio de adquisición de la base como entrada fija por alternativa.
- Estado inicial y objetivo: base, ilvl, rareza, afijos, restricciones relevantes y combinación objetivo.
- Construir probabilidades de transición a partir de datos de crafting. Reutilizar esta estructura mientras no cambien las reglas, el objetivo o los pools relevantes.
- Introducir precios para resolver la política y el coste esperado. El precio de adquisición se suma al final, no altera las decisiones dentro de un proceso sobre una base ya adquirida.
- Coste total = coste base + coste esperado de currencies. Comparar alternativas con el mismo objetivo.

## Enfoque matemático
Modelar cada método como proceso de decisión de Markov de coste total hasta un estado objetivo absorbente. Bellman: V(s)=min_a[c(a)+sum_t P(t|s,a)V(t)], V(objetivo)=0. Considerar solo acciones válidas; detectar objetivos inalcanzables y políticas que no terminan. Evaluar políticas mediante sistemas lineales cuando proceda; explorar iteración de políticas/valores. No desplegar todas las secuencias: reutilizar estados equivalentes. La equivalencia exige preservar probabilidades, costes y condición objetivo; un afijo malo del mismo grupo que el objetivo puede bloquearlo. En raros, identidad, grupos, tiers y ocupación pueden importar. La complejidad depende de estados y transiciones, no simplemente del número de parámetros. Poda por dominancia solo si se demuestra que no elimina una alternativa óptima, considerando consecuencias futuras. Monte Carlo no es el método de producción preferido; puede servir de validación independiente. Experiencia previa: simulaciones de Chaos sobre raros tardaban una o dos horas.

## Primer modelo: mágico, Augmentation / Annulment
Abstracción inicial: cada lado vacío, válido o inválido (hasta nueve combinaciones; comprobar alcanzabilidad y equivalencia). Parámetros: probabilidad condicional de prefijo válido, de sufijo válido, proporción de peso entre lados cuando ambos están disponibles y relación de precios Annul/Augmentation. Normalizar pesos y costes cuando sea válido. La política puede decidir añadir, anular o finalizar. Verificar reglas de Transmutation y estado inicial real; no asumir que un mágico vacío sea un estado legal. Si hay un afijo bueno y otro malo, una anulación equiprobable puede eliminar el bueno. No asumir que reiniciar siempre sea óptimo.

Ejemplos discutidos (NO validados): p=1/3 en ambos lados; se mencionaron 8 Augmentation y 6 Annulment, 68 Chaos. Caso asimétrico p_prefijo=1/3, p_sufijo=1/13, precios Perfect Augmentation=4 Chaos, Annulment=6 Chaos; se mencionaron 41 y 39 orbes, 398 Chaos (~15 Divine a 26–27 Chaos/Divine). Estas cantidades no se derivaron de un sistema verificado y no deben usarse como resultados definitivos. Recalcular desde cero con estados, reglas y probabilidades explícitos.

## Otros modelos candidatos
- Base rara: Chaos, Exalted y Omens Sinistral/Dextral Exaltation para controlar el lado al añadir, según reglas verificadas. Comparar también Annulment + Exalted si cambian precios.
- Chaos frente a Greater Chaos: ejemplo hipotético coste 3:1 y pool normal 10.000. Si peso objetivo constante y demás condiciones equivalentes, el pool Greater debe ser inferior a un tercio para reducir coste por éxito; al 20% el coste esperado sería 40% menor en un modelo de intentos independientes. No extrapolar automáticamente a estados complejos.
- Restricciones por base y rareza (p. ej. anillos de Breach) y rareza irreversible: discusión futura, no ampliar el alcance actual. Verificar reglas de juego antes de implementar.

## Ejemplo de comparación
Base normal 30 Divine + crafting provisional 15 = 45 Divine. Base rara reutilizable, no corrupta ni fracturada, 15 Divine: puede consumir hasta 30 Divine en crafting para empatar. No es una recomendación de compra; ilustra por qué sumar el precio inicial y comparar métodos. El usuario analiza por su cuenta tiempo, riesgo y mercado.

## Próximo paso
Formalizar y validar el primer modelo de forma aislada: estados legales, acciones, probabilidades, ecuaciones y casos de prueba; obtener cantidades esperadas por currency y coste. Después definir el segundo modelo y comparar. No implementar todavía ni alterar los comparadores existentes. El README actual documenta precios compartidos editables y snapshots horarios PoE2Scout; aprovechar esa separación cuando corresponda, sin asumir precios en vivo.
