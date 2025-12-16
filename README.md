# Raspberry Pi Slideshow Server

Sistema de presentación de diapositivas automático para Raspberry Pi 3B+ con control HDMI-CEC para encender la TV automáticamente cuando se sube nuevo contenido.

## Características

- **Interfaz web amigable** con diseño rojo y blanco para subir fotos y videos
- **Autenticación simple** con usuario y contraseña para proteger la subida
- **Reproducción automática** en pantalla completa tipo slideshow
- **Tiempo de reproducción configurable** para cada foto
- **Soporte para videos** que se reproducen completos
- **Control HDMI-CEC** para encender la TV automáticamente
- **Detección de nuevo contenido** para activar la reproducción
- **Acceso desde cualquier dispositivo** en la red local
- **Slideshow público** visible sin autenticación
- **Docker optimizado** para Raspberry Pi 3B+ (ARM)

## Requisitos

### Hardware

| Componente | Especificación |
|------------|----------------|
| Raspberry Pi | 3B+ o superior |
| Almacenamiento | MicroSD de 16GB mínimo |
| Conexión | HDMI a TV compatible con CEC |
| Red | Ethernet o WiFi |

### Software

| Software | Versión |
|----------|---------|
| Raspberry Pi OS | Bullseye o superior |
| Docker | 20.10+ |
| Docker Compose | 2.0+ |

## Instalación

### 1. Preparar la Raspberry Pi

Actualiza el sistema operativo e instala Docker:

```bash
# Actualizar sistema
sudo apt update && sudo apt upgrade -y

# Instalar Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Agregar usuario al grupo docker
sudo usermod -aG docker $USER

# Instalar Docker Compose
sudo apt install -y docker-compose-plugin

# Reiniciar para aplicar cambios de grupo
sudo reboot
```

### 2. Instalar cec-utils (para control de TV)

```bash
sudo apt install -y cec-utils
```

Verifica que CEC funciona:

```bash
echo "scan" | cec-client -s -d 1
```

Deberías ver los dispositivos CEC conectados a tu TV.

### 3. Clonar el proyecto

```bash
cd ~
git clone https://github.com/tu-usuario/raspi-slideshow.git
cd raspi-slideshow
```

### 4. Configurar variables de entorno

Crea el archivo `.env` con la configuración:

```bash
# Crear archivo de configuración
cat > .env << 'EOF'
# Base de datos
DATABASE_URL=mysql://slideshow:slideshowpassword@db:3306/slideshow
MYSQL_ROOT_PASSWORD=rootpassword
MYSQL_PASSWORD=slideshowpassword

# Seguridad (¡CAMBIA ESTO!)
JWT_SECRET=tu-secreto-aleatorio-muy-largo-aqui

# Autenticación de administrador (¡CAMBIA ESTO!)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=tu-contraseña-segura-aqui

# Servidor
PORT=3000
NODE_ENV=production
EOF
```

**Importante:** 
- Cambia `JWT_SECRET` por un valor aleatorio largo y único
- Cambia `ADMIN_USERNAME` y `ADMIN_PASSWORD` por tus credenciales deseadas
- Estas credenciales se usan para acceder a la interfaz de subida de archivos

### 5. Iniciar los contenedores

```bash
docker compose up -d
```

La primera vez tardará varios minutos en descargar las imágenes y construir el contenedor.

### 6. Verificar la instalación

```bash
# Ver logs
docker compose logs -f slideshow

# Verificar que los contenedores están corriendo
docker compose ps
```

La aplicación estará disponible en `http://<IP-RASPBERRY>:3000`

## Autenticación

La interfaz de administración (subida de archivos, configuración, control CEC) está protegida con usuario y contraseña.

### Acceso

| URL | Descripción | Requiere Login |
|-----|-------------|----------------|
| `http://<IP>:3000/` | Panel de administración | Sí |
| `http://<IP>:3000/login` | Página de inicio de sesión | No |
| `http://<IP>:3000/slideshow` | Vista de reproducción | No |

### Credenciales

Las credenciales se configuran en las variables de entorno:

```bash
ADMIN_USERNAME=tu-usuario
ADMIN_PASSWORD=tu-contraseña
```

**Valores por defecto** (si no se configuran):
- Usuario: `admin`
- Contraseña: `slideshow123`

**Importante:** Cambia las credenciales por defecto en producción.

### Cambiar credenciales

Para cambiar las credenciales:

1. Edita el archivo `.env`
2. Modifica `ADMIN_USERNAME` y `ADMIN_PASSWORD`
3. Reinicia el contenedor: `docker compose restart slideshow`

## Configuración de Autoarranque

Para que el slideshow inicie automáticamente al encender la Raspberry Pi:

### Opción 1: Systemd Service (Recomendado)

```bash
# Crear archivo de servicio
sudo tee /etc/systemd/system/raspi-slideshow.service << 'EOF'
[Unit]
Description=Raspberry Pi Slideshow Server
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/pi/raspi-slideshow
ExecStart=/usr/bin/docker compose up -d
ExecStop=/usr/bin/docker compose down
User=pi

[Install]
WantedBy=multi-user.target
EOF

# Habilitar servicio
sudo systemctl enable raspi-slideshow.service
sudo systemctl start raspi-slideshow.service
```

### Opción 2: Crontab

```bash
crontab -e
```

Agrega la siguiente línea:

```
@reboot cd /home/pi/raspi-slideshow && docker compose up -d
```

## Configuración de Permisos CEC

Para que el contenedor Docker pueda controlar la TV vía HDMI-CEC:

### 1. Agregar usuario al grupo video

```bash
sudo usermod -aG video $USER
```

### 2. Configurar permisos del dispositivo

```bash
# Crear regla udev para permisos persistentes
sudo tee /etc/udev/rules.d/99-cec.rules << 'EOF'
SUBSYSTEM=="vchiq", GROUP="video", MODE="0660"
EOF

# Recargar reglas
sudo udevadm control --reload-rules
sudo udevadm trigger
```

### 3. Verificar acceso CEC desde Docker

```bash
docker compose exec slideshow cec-client -l
```

## Uso

### Interfaz Web

1. Abre un navegador en cualquier dispositivo de tu red local
2. Navega a `http://<IP-RASPBERRY>:3000`
3. Sube fotos y videos arrastrándolos o haciendo clic en el área de subida
4. Configura el tiempo de reproducción para cada foto
5. Haz clic en "Ver Slideshow" para iniciar la reproducción

### Controles del Slideshow

| Tecla | Acción |
|-------|--------|
| Espacio / K | Pausar/Reproducir |
| ← / P | Anterior |
| → / N | Siguiente |
| M | Silenciar/Activar audio |
| Esc | Volver al inicio |

### Control de TV (CEC)

Desde la interfaz web puedes:

- **Encender TV**: Botón "Encender TV" en la página principal
- **Auto-encendido**: Activa la opción "Encender TV con CEC" en configuración

También puedes usar el script de línea de comandos:

```bash
# Encender TV
./scripts/cec-control.sh on

# Apagar TV
./scripts/cec-control.sh off

# Establecer Raspberry Pi como fuente activa
./scripts/cec-control.sh active

# Ver estado
./scripts/cec-control.sh status
```

## Configuración de Red

### Encontrar la IP de tu Raspberry Pi

```bash
hostname -I
```

### Configurar IP estática (recomendado)

Edita `/etc/dhcpcd.conf`:

```bash
sudo nano /etc/dhcpcd.conf
```

Agrega al final:

```
interface eth0
static ip_address=192.168.1.100/24
static routers=192.168.1.1
static domain_name_servers=192.168.1.1 8.8.8.8
```

Reinicia el servicio:

```bash
sudo systemctl restart dhcpcd
```

## Solución de Problemas

### La TV no responde a comandos CEC

1. Verifica que tu TV soporte HDMI-CEC (puede llamarse Anynet+, Bravia Sync, SimpLink, etc.)
2. Habilita CEC en la configuración de tu TV
3. Prueba con diferentes puertos HDMI
4. Ejecuta `echo "scan" | cec-client -s -d 1` para verificar la conexión

### El contenedor no inicia

```bash
# Ver logs detallados
docker compose logs -f

# Verificar estado de contenedores
docker compose ps

# Reiniciar contenedores
docker compose restart
```

### No puedo acceder a la interfaz web

1. Verifica que el contenedor está corriendo: `docker compose ps`
2. Verifica el firewall: `sudo ufw status`
3. Prueba acceder localmente: `curl http://localhost:3000`

### Error de permisos con CEC

```bash
# Verificar permisos del dispositivo
ls -la /dev/vchiq

# Agregar usuario al grupo video
sudo usermod -aG video $USER

# Reiniciar sesión
logout
```

## Estructura del Proyecto

```
raspi-slideshow/
├── client/                 # Frontend React
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.tsx    # Página principal de subida
│   │   │   └── Slideshow.tsx # Vista de reproducción
│   │   └── ...
├── server/                 # Backend Express + tRPC
│   ├── routers.ts          # API endpoints
│   ├── db.ts               # Funciones de base de datos
│   └── ...
├── drizzle/                # Esquema de base de datos
│   └── schema.ts
├── scripts/
│   └── cec-control.sh      # Script de control CEC
├── Dockerfile              # Imagen Docker para ARM
├── docker-compose.yml      # Configuración de servicios
└── README.md               # Esta documentación
```

## API Endpoints

| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `/api/trpc/media.list` | GET | Listar todos los archivos |
| `/api/trpc/media.upload` | POST | Subir nuevo archivo |
| `/api/trpc/media.update` | POST | Actualizar archivo |
| `/api/trpc/media.delete` | POST | Eliminar archivo |
| `/api/trpc/settings.get` | GET | Obtener configuración |
| `/api/trpc/settings.update` | POST | Actualizar configuración |
| `/api/trpc/cec.turnOnTv` | POST | Encender TV |
| `/api/trpc/cec.turnOffTv` | POST | Apagar TV |

## Licencia

MIT License - Libre para uso personal y comercial.

## Soporte

Si encuentras problemas o tienes sugerencias, abre un issue en el repositorio de GitHub.
