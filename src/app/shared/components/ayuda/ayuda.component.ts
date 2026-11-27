import { Component, EventEmitter, Input, Output } from '@angular/core';

const AYUDA: Record<string, string[]> = {
  dashboard: ['Resume el estado de tus pedidos y del inventario.', 'Entra a un módulo desde el menú lateral o con Alt + número.'],
  productos: ['Busca por nombre o filtra por país y bodega.', 'Usa «Nuevo producto» para registrarlo; los campos con * son obligatorios.'],
  inventario: ['Administra bodegas, pasillos y estantes.', 'Primero crea la bodega, luego sus pasillos y estantes.'],
  ordenes: ['Selecciona un pedido (clic o Enter) para ver su detalle.', 'Puedes cancelar un pedido antes de que se entregue; el stock vuelve al inventario.'],
  envios: ['Toma un envío disponible y actualiza su estado cuando avance.'],
  usuarios: ['Crea empleados indicando su rol y activa o desactiva cuentas.'],
  estados: ['Consulta los estados que usa el sistema, agrupados por tipo.'],
  perfil: ['Actualiza tus datos y tu dirección de entrega.'],
};

@Component({
  selector: 'app-ayuda',
  standalone: true,
  templateUrl: './ayuda.component.html',
})
export class AyudaComponent {
  @Input() modulo = 'dashboard';
  @Input() titulo = '';
  @Input() atajos: { teclas: string; accion: string }[] = [];
  @Output() cerrar = new EventEmitter<void>();

  get pasos(): string[] {
    return AYUDA[this.modulo] ?? AYUDA['dashboard'];
  }
}
