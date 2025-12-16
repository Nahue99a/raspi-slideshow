# Project TODO - Raspberry Pi Slideshow Server

## Core Features
- [x] Esquema de base de datos para archivos multimedia (fotos/videos)
- [x] API para subir archivos multimedia
- [x] API para listar y eliminar archivos
- [x] API para configurar tiempo de reproducción por foto
- [x] Almacenamiento de archivos en S3

## Frontend - Interfaz de Subida
- [x] Diseño con esquema de colores rojo y blanco
- [x] Formulario de subida de fotos y videos
- [x] Lista de archivos subidos con preview
- [x] Configuración de duración por foto
- [x] Eliminación de archivos

## Frontend - Vista de Reproducción (Slideshow)
- [x] Vista fullscreen para reproducción automática
- [x] Reproducción de fotos con duración configurada
- [x] Reproducción de videos completos
- [x] Detección automática de nuevos archivos
- [x] Transiciones suaves entre slides

## Control HDMI-CEC
- [x] Endpoint para encender TV vía CEC
- [x] Detección de nuevos archivos para activar TV
- [x] Script de control CEC para Raspberry Pi

## Docker y Despliegue
- [x] Dockerfile para arquitectura ARM (Raspberry Pi 3B+)
- [x] docker-compose.yml con acceso a dispositivo CEC
- [x] Configuración de volúmenes para persistencia

## Documentación
- [x] Guía de instalación en Raspberry Pi
- [x] Configuración de permisos CEC
- [x] Configuración de autoarranque
- [x] Solución de problemas comunes

## Autenticación Simple
- [x] Credenciales configurables via variables de entorno (ADMIN_USERNAME, ADMIN_PASSWORD)
- [x] Endpoint de login con validación de credenciales
- [x] Middleware de protección para endpoints de subida/eliminación
- [x] Página de login con diseño rojo y blanco
- [x] Persistencia de sesión con cookie
- [x] Slideshow público sin autenticación
- [x] Actualizar documentación con configuración de credenciales
- [x] Tests para autenticación

## Scripts y Documentación de Despliegue
- [x] Script de instalación automatizada (install.sh)
- [x] Script de control del servicio (slideshow-ctl.sh)
- [x] Script de control CEC (cec-control.sh)
- [x] Guía paso a paso detallada en Markdown
- [x] Guía de inicio rápido
- [x] Documentación de solución de problemas
