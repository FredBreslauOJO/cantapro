import {t} from '../lib/locale.js';

export default function Logo({ className = "w-28", iconOnly = false }) {
  if (iconOnly) {
    return (
      <img
        src="/CantaPro-Icon.svg"
        alt={t("Canta Pro Ícone", "Canta Pro icon", "Icono de Canta Pro")}
        className={className}
        draggable="false"
      />
    );
  }

  return (
    <img
      src="/CantaProLogo.svg"
      alt={t("Canta Pro Logo", "Canta Pro logo", "Logo de Canta Pro")}
      className={className}
      draggable="false"
    />
  );
}
