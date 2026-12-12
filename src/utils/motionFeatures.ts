// Motor de animación de framer-motion (gestos, variants, exit, inView). Se descarga aparte
// desde LazyMotion en main.tsx; los componentes usan `m.*`, que pesa una fracción de `motion.*`.
// No usamos layout ni drag; si algún día hacen falta, cambiar a domMax.
import { domAnimation } from "framer-motion";

export default domAnimation;
