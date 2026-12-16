# Reglas del proyecto

## Entrega de cambios

- Al terminar cada cambio, entrega un ticket en español listo para copiar. Incluye un título descriptivo, **Qué se hizo**, **Verificación** y **Pendiente** si queda algo por hacer. No antepongas códigos como `COD-02 —` ni uses comillas angulares en el título.

## Modales

- Usa el componente compartido `tp-dialog` para los modales. Cerrar sin completar la acción requiere pulsar **Cancelar**, **Cerrar** o la **X**. Un clic fuera del modal, el fondo y la tecla **Escape** no deben cerrarlo.
- Una acción explícita como **Guardar**, **Aplicar** o **Confirmar** puede cerrar el modal al completarse correctamente. Si falla, conserva el modal abierto para que el usuario pueda corregir o reintentar.
- Los desplegables y selectores dentro de un modal pueden cerrarse por separado; ese cierre no debe cerrar el modal.
- Mientras haya un modal abierto, bloquea el desplazamiento del fondo. El contenido del modal debe poder desplazarse sin transferir el movimiento al fondo cuando llegue a sus límites. Al cerrar el último modal, la página debe conservar su posición y volver a desplazarse normalmente.
