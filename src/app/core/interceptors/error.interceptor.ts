import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { CognitoAuthService } from '../auth/cognito-auth.service';

const COGNITO_ONLY_PREFIXES = ['/api/ordenes', '/api/productos'];

/** Mensaje que envía la API (texto, "mensaje", "error" o errores de validación), si es apto para mostrar. */
function mensajeDeLaApi(error: HttpErrorResponse): string | undefined {
  const cuerpo = error.error;
  if (typeof cuerpo === 'string') {
    return cuerpo && cuerpo.length < 300 && !cuerpo.startsWith('<') ? cuerpo : undefined;
  }
  if (cuerpo?.errores) return Object.values(cuerpo.errores as Record<string, string>).join('. ');
  return cuerpo?.mensaje ?? cuerpo?.message ?? cuerpo?.error;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router       = inject(Router);
  const authService  = inject(AuthService);
  const cognitoAuth  = inject(CognitoAuthService);
  const toast        = inject(ToastService);

  const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      switch (error.status) {
        case 0:
          if (isWrite) {
            toast.warning(
              'Sin conexión con el servidor',
              'El cambio se aplicó localmente pero no se guardó en la base de datos.',
            );
          }
          break;

        case 401: {
          const isCognitoOnlyRoute = COGNITO_ONLY_PREFIXES.some(p => req.url.includes(p));
          if (!isCognitoOnlyRoute && cognitoAuth.isLoggedIn() && !authService.isLoggedIn()) break;
          if (isCognitoOnlyRoute && !cognitoAuth.isLoggedIn()) {
            toast.warning(
              'Requiere sesión de AWS Cognito',
              'Órdenes y Productos solo se pueden gestionar con "Iniciar sesión con AWS Cognito".',
            );
            break;
          }
          toast.error('Sesión expirada', 'Inicia sesión nuevamente.');
          authService.logout();
          router.navigate(['/login']);
          break;
        }

        case 403: {
          const isCognitoOnlyRoute403 = COGNITO_ONLY_PREFIXES.some(p => req.url.includes(p));
          const onlyCognitoSession = cognitoAuth.isLoggedIn() && !authService.isLoggedIn();

          if (authService.isMockSession()) {
            toast.warning(
              'Modo sin conexión',
              'Sesión local activa — cierra sesión e ingresa nuevamente con el servidor corriendo para guardar cambios.',
            );
          } else if (isWrite && onlyCognitoSession && !isCognitoOnlyRoute403) {
            toast.warning(
              'Sin permiso',
              'Tu rol no tiene autorización para realizar esta acción.',
            );
          } else if (isWrite) {
            toast.error('Sin permiso', 'No tienes autorización para realizar esta acción.');
          }
          // GET con 403: silencioso — el componente maneja el null con catchError
          break;
        }

        case 404:
          if (isWrite) toast.error('Recurso no encontrado', 'El elemento que intentas modificar no existe.');
          break;

        case 422:
        case 400:
          toast.error('Datos inválidos', mensajeDeLaApi(error) ?? 'Revisa los campos e intenta de nuevo.');
          break;

        case 409:
          if (isWrite) toast.error('No se pudo completar', mensajeDeLaApi(error) ?? 'El dato ya existe o está en uso.');
          break;

        case 503:
          if (isWrite) {
            toast.error('Servicio no disponible', mensajeDeLaApi(error) ?? 'No se pudo guardar. Intenta de nuevo más tarde.');
          }
          break;

        case 500:
        case 502:
          if (isWrite) {
            toast.error('Error del servidor', 'No se pudo guardar. Intenta de nuevo más tarde.');
          }
          break;
      }
      return throwError(() => error);
    }),
  );
};
