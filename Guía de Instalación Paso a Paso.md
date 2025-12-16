# Guía de Instalación Paso a Paso

## Raspberry Pi Slideshow Server

Esta guía te llevará paso a paso por el proceso completo de instalación del servidor de slideshow en tu Raspberry Pi 3B+. Al finalizar, tendrás un sistema funcionando que te permitirá subir fotos y videos desde cualquier dispositivo en tu red local y mostrarlos automáticamente en tu TV.

---

## Tabla de Contenidos

1. [Requisitos Previos](#1-requisitos-previos)
2. [Preparación de la Raspberry Pi](#2-preparación-de-la-raspberry-pi)
3. [Instalación de Docker](#3-instalación-de-docker)
4. [Instalación de cec-utils](#4-instalación-de-cec-utils)
5. [Descarga del Proyecto](#5-descarga-del-proyecto)
6. [Configuración](#6-configuración)
7. [Primer Inicio](#7-primer-inicio)
8. [Configuración de Inicio Automático](#8-configuración-de-inicio-automático)
9. [Verificación y Pruebas](#9-verificación-y-pruebas)
10. [Solución de Problemas](#10-solución-de-problemas)

---

## 1. Requisitos Previos

Antes de comenzar, asegúrate de tener todo lo necesario para la instalación.

### Hardware Requerido

| Componente | Especificación Mínima | Recomendado |
|------------|----------------------|-------------|
| Raspberry Pi | 3B+ | 4B (2GB+) |
| Tarjeta MicroSD | 16 GB | 32 GB o más |
| Fuente de alimentación | 5V 2.5A | 5V 3A oficial |
| Cable HDMI | Cualquiera | HDMI 2.0 |
| Conexión de red | WiFi o Ethernet | Ethernet (más estable) |

### Software Requerido

Tu Raspberry Pi debe tener instalado **Raspberry Pi OS** (anteriormente Raspbian). Se recomienda la versión **Bullseye** o superior. Puedes descargarlo desde [raspberrypi.com/software](https://www.raspberrypi.com/software/).

### Verificar tu TV

Tu televisor debe ser compatible con **HDMI-CEC** para que la función de encendido automático funcione. Esta tecnología tiene diferentes nombres según el fabricante:

| Fabricante | Nombre Comercial |
|------------|------------------|
| Samsung | Anynet+ |
| LG | SimpLink |
| Sony | Bravia Sync |
| Philips | EasyLink |
| Panasonic | VIERA Link |
| Sharp | Aquos Link |

---

## 2. Preparación de la Raspberry Pi

### Paso 2.1: Conectar y Encender

Conecta tu Raspberry Pi a la TV mediante HDMI, conecta el cable de red (o configura WiFi) y enciéndela. Si es la primera vez que la usas, sigue el asistente de configuración inicial.

### Paso 2.2: Acceder por SSH (Recomendado)

Para mayor comodidad, te recomiendo acceder a tu Raspberry Pi desde otra computadora usando SSH. Esto te permitirá copiar y pegar los comandos fácilmente.

Primero, habilita SSH en tu Raspberry Pi. Puedes hacerlo de dos formas:

**Opción A: Desde la interfaz gráfica**

Abre el menú de Raspberry Pi, ve a **Preferencias** → **Configuración de Raspberry Pi** → pestaña **Interfaces** → activa **SSH**.

**Opción B: Desde la terminal**

```bash
sudo raspi-config
```

Navega a **Interface Options** → **SSH** → **Yes** → **OK** → **Finish**.

### Paso 2.3: Encontrar la IP de tu Raspberry Pi

Ejecuta el siguiente comando para ver la dirección IP:

```bash
hostname -I
```

Verás algo como `192.168.1.100`. Anota esta dirección, la necesitarás para acceder a la aplicación.

### Paso 2.4: Conectar desde otra computadora

Desde tu computadora (Windows, Mac o Linux), abre una terminal y ejecuta:

```bash
ssh pi@192.168.1.100
```

Reemplaza `192.168.1.100` con la IP de tu Raspberry Pi. La contraseña por defecto es `raspberry` (cámbiala después por seguridad).

### Paso 2.5: Actualizar el Sistema

Es importante tener el sistema actualizado antes de instalar nuevos paquetes:

```bash
sudo apt update && sudo apt upgrade -y
```

Este proceso puede tardar varios minutos dependiendo de cuántas actualizaciones haya pendientes.

---

## 3. Instalación de Docker

Docker nos permite ejecutar la aplicación en un contenedor aislado, lo que facilita la instalación y evita conflictos con otros programas.

### Paso 3.1: Descargar e Instalar Docker

Ejecuta el script oficial de instalación de Docker:

```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```

La instalación tardará unos minutos. Verás mucho texto en pantalla, esto es normal.

### Paso 3.2: Agregar tu Usuario al Grupo Docker

Para poder usar Docker sin `sudo`, agrega tu usuario al grupo docker:

```bash
sudo usermod -aG docker $USER
```

### Paso 3.3: Aplicar los Cambios de Grupo

Para que los cambios surtan efecto, cierra sesión y vuelve a entrar:

```bash
logout
```

Luego vuelve a conectarte por SSH.

### Paso 3.4: Verificar la Instalación

Comprueba que Docker funciona correctamente:

```bash
docker --version
```

Deberías ver algo como: `Docker version 24.0.x, build xxxxxxx`

También verifica Docker Compose:

```bash
docker compose version
```

Deberías ver: `Docker Compose version v2.x.x`

---

## 4. Instalación de cec-utils

El paquete `cec-utils` permite controlar tu TV a través del cable HDMI usando el protocolo CEC.

### Paso 4.1: Instalar cec-utils

```bash
sudo apt install -y cec-utils
```

### Paso 4.2: Configurar Permisos

Agrega tu usuario al grupo `video` para poder acceder al dispositivo CEC:

```bash
sudo usermod -aG video $USER
```

Crea una regla udev para permisos persistentes:

```bash
echo 'SUBSYSTEM=="vchiq", GROUP="video", MODE="0660"' | sudo tee /etc/udev/rules.d/99-cec.rules
sudo udevadm control --reload-rules
sudo udevadm trigger
```

### Paso 4.3: Probar la Conexión CEC

Verifica que tu Raspberry Pi puede comunicarse con la TV:

```bash
echo "scan" | cec-client -s -d 1
```

Deberías ver una lista de dispositivos conectados. Si tu TV está encendida, aparecerá en la lista.

### Paso 4.4: Probar el Control de la TV

Prueba encender la TV (si está en standby):

```bash
echo "on 0" | cec-client -s -d 1
```

Y apagarla:

```bash
echo "standby 0" | cec-client -s -d 1
```

Si estos comandos funcionan, el control CEC está configurado correctamente.

---

## 5. Descarga del Proyecto

### Paso 5.1: Crear el Directorio del Proyecto

```bash
mkdir -p ~/raspi-slideshow
cd ~/raspi-slideshow
```

### Paso 5.2: Descargar los Archivos

Tienes dos opciones para obtener los archivos del proyecto:

**Opción A: Clonar desde Git (si tienes el repositorio)**

```bash
git clone https://github.com/tu-usuario/raspi-slideshow.git .
```

**Opción B: Descargar manualmente**

Si descargaste los archivos como ZIP, transfiérelos a la Raspberry Pi usando `scp` desde tu computadora:

```bash
# Desde tu computadora (no desde la Raspberry Pi)
scp -r raspi-slideshow/* pi@192.168.1.100:~/raspi-slideshow/
```

### Paso 5.3: Verificar los Archivos

Asegúrate de que los archivos principales existen:

```bash
ls -la ~/raspi-slideshow/
```

Deberías ver al menos estos archivos:
- `docker-compose.yml`
- `Dockerfile`
- `scripts/` (directorio con scripts)

---

## 6. Configuración

### Paso 6.1: Crear el Archivo de Configuración

El archivo `.env` contiene todas las configuraciones sensibles. Créalo con el siguiente comando:

```bash
cd ~/raspi-slideshow
nano .env
```

Copia y pega el siguiente contenido, **modificando los valores marcados**:

```bash
# ============================================
# Base de Datos
# ============================================
DATABASE_URL=mysql://slideshow:TU_PASSWORD_DB@db:3306/slideshow
MYSQL_ROOT_PASSWORD=TU_PASSWORD_ROOT
MYSQL_PASSWORD=TU_PASSWORD_DB
MYSQL_DATABASE=slideshow
MYSQL_USER=slideshow

# ============================================
# Seguridad
# ============================================
# Genera un secreto aleatorio con: openssl rand -base64 32
JWT_SECRET=TU_SECRETO_JWT_AQUI

# ============================================
# Autenticación de Administrador
# ============================================
ADMIN_USERNAME=admin
ADMIN_PASSWORD=TU_PASSWORD_ADMIN

# ============================================
# Servidor
# ============================================
PORT=3000
NODE_ENV=production
```

**Importante:** Reemplaza todos los valores que empiezan con `TU_` por valores seguros.

Para generar contraseñas seguras, puedes usar:

```bash
# Generar una contraseña aleatoria
openssl rand -base64 16
```

Guarda el archivo presionando `Ctrl+O`, luego `Enter`, y sal con `Ctrl+X`.

### Paso 6.2: Proteger el Archivo de Configuración

Asegura que solo tu usuario pueda leer el archivo:

```bash
chmod 600 .env
```

---

## 7. Primer Inicio

### Paso 7.1: Construir e Iniciar los Contenedores

Desde el directorio del proyecto, ejecuta:

```bash
cd ~/raspi-slideshow
docker compose up -d
```

La primera vez, Docker descargará las imágenes necesarias y construirá la aplicación. Este proceso puede tardar **10-20 minutos** en una Raspberry Pi 3B+.

### Paso 7.2: Verificar que los Contenedores Están Corriendo

```bash
docker compose ps
```

Deberías ver dos contenedores con estado "Up":
- `raspi-slideshow-slideshow-1` (la aplicación)
- `raspi-slideshow-db-1` (la base de datos)

### Paso 7.3: Ver los Logs

Si algo no funciona, revisa los logs:

```bash
docker compose logs -f
```

Presiona `Ctrl+C` para salir de los logs.

### Paso 7.4: Acceder a la Aplicación

Abre un navegador en cualquier dispositivo de tu red local y ve a:

```
http://192.168.1.100:3000
```

Reemplaza `192.168.1.100` con la IP de tu Raspberry Pi.

Deberías ver la página de login. Ingresa con las credenciales que configuraste en el archivo `.env`.

---

## 8. Configuración de Inicio Automático

Para que el slideshow inicie automáticamente cuando enciendas la Raspberry Pi, configura un servicio systemd.

### Paso 8.1: Crear el Archivo de Servicio

```bash
sudo nano /etc/systemd/system/raspi-slideshow.service
```

Copia y pega el siguiente contenido:

```ini
[Unit]
Description=Raspberry Pi Slideshow Server
Requires=docker.service
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/pi/raspi-slideshow
ExecStart=/usr/bin/docker compose up -d
ExecStop=/usr/bin/docker compose down
ExecReload=/usr/bin/docker compose restart
User=pi
Group=docker
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

**Nota:** Si tu usuario no es `pi`, cambia `/home/pi/` por `/home/tu_usuario/` y `User=pi` por `User=tu_usuario`.

Guarda con `Ctrl+O`, `Enter`, y sal con `Ctrl+X`.

### Paso 8.2: Habilitar el Servicio

```bash
sudo systemctl daemon-reload
sudo systemctl enable raspi-slideshow.service
```

### Paso 8.3: Probar el Servicio

```bash
sudo systemctl start raspi-slideshow
sudo systemctl status raspi-slideshow
```

Deberías ver "active (exited)" o "active (running)" en verde.

### Paso 8.4: Comandos Útiles del Servicio

| Comando | Descripción |
|---------|-------------|
| `sudo systemctl start raspi-slideshow` | Iniciar el servicio |
| `sudo systemctl stop raspi-slideshow` | Detener el servicio |
| `sudo systemctl restart raspi-slideshow` | Reiniciar el servicio |
| `sudo systemctl status raspi-slideshow` | Ver estado del servicio |
| `sudo systemctl enable raspi-slideshow` | Habilitar inicio automático |
| `sudo systemctl disable raspi-slideshow` | Deshabilitar inicio automático |

---

## 9. Verificación y Pruebas

### Paso 9.1: Probar la Subida de Archivos

1. Abre `http://192.168.1.100:3000` en tu navegador
2. Inicia sesión con tus credenciales
3. Arrastra una foto al área de subida
4. Verifica que aparece en la lista de archivos

### Paso 9.2: Probar el Slideshow

1. Haz clic en "Ver Slideshow" o "Iniciar Slideshow"
2. Verifica que la foto se muestra en pantalla completa
3. Presiona `Esc` para volver

### Paso 9.3: Probar el Control de TV

1. Desde la interfaz web, haz clic en "Encender TV"
2. Verifica que tu TV se enciende (si estaba en standby)

### Paso 9.4: Probar desde Otro Dispositivo

1. Desde tu celular o tablet, conectado a la misma red WiFi
2. Abre el navegador y ve a `http://192.168.1.100:3000`
3. Sube una foto y verifica que aparece en el slideshow

---

## 10. Solución de Problemas

### Problema: "Cannot connect to the Docker daemon"

**Causa:** Docker no está corriendo o no tienes permisos.

**Solución:**
```bash
# Verificar que Docker está corriendo
sudo systemctl start docker

# Verificar que estás en el grupo docker
groups $USER

# Si no aparece "docker", agrégalo y reinicia sesión
sudo usermod -aG docker $USER
logout
```

### Problema: La TV no responde a comandos CEC

**Causa:** CEC no está habilitado en la TV o hay problemas de permisos.

**Solución:**
1. Verifica que CEC está habilitado en la configuración de tu TV
2. Prueba con diferentes puertos HDMI
3. Verifica permisos:
```bash
ls -la /dev/vchiq
# Debería mostrar: crw-rw---- 1 root video ...

# Si no, recarga las reglas udev
sudo udevadm control --reload-rules
sudo udevadm trigger
```

### Problema: No puedo acceder a la interfaz web

**Causa:** El contenedor no está corriendo o hay problemas de red.

**Solución:**
```bash
# Verificar contenedores
docker compose ps

# Ver logs de errores
docker compose logs slideshow

# Verificar que el puerto está escuchando
sudo netstat -tlnp | grep 3000

# Verificar firewall
sudo ufw status
# Si está activo, permitir el puerto
sudo ufw allow 3000/tcp
```

### Problema: Error "database connection refused"

**Causa:** La base de datos no está lista o hay problemas de configuración.

**Solución:**
```bash
# Esperar a que la base de datos inicie (puede tardar 1-2 minutos)
docker compose logs db

# Reiniciar los contenedores
docker compose down
docker compose up -d

# Verificar las variables de entorno
cat .env | grep MYSQL
```

### Problema: La construcción de Docker falla

**Causa:** Falta de memoria o espacio en disco.

**Solución:**
```bash
# Verificar espacio en disco
df -h

# Limpiar imágenes Docker no usadas
docker system prune -a

# Si hay poca memoria, agregar swap
sudo dphys-swapfile swapoff
sudo nano /etc/dphys-swapfile
# Cambiar CONF_SWAPSIZE=100 a CONF_SWAPSIZE=1024
sudo dphys-swapfile setup
sudo dphys-swapfile swapon
```

---

## Comandos de Referencia Rápida

| Acción | Comando |
|--------|---------|
| Iniciar slideshow | `cd ~/raspi-slideshow && docker compose up -d` |
| Detener slideshow | `cd ~/raspi-slideshow && docker compose down` |
| Ver logs | `cd ~/raspi-slideshow && docker compose logs -f` |
| Reiniciar | `cd ~/raspi-slideshow && docker compose restart` |
| Ver estado | `cd ~/raspi-slideshow && docker compose ps` |
| Encender TV | `echo "on 0" \| cec-client -s -d 1` |
| Apagar TV | `echo "standby 0" \| cec-client -s -d 1` |
| Ver IP | `hostname -I` |

---

## Estructura de URLs

| URL | Descripción | Requiere Login |
|-----|-------------|----------------|
| `http://IP:3000/` | Panel de administración | Sí |
| `http://IP:3000/login` | Página de login | No |
| `http://IP:3000/slideshow` | Vista de reproducción | No |

---

## Contacto y Soporte

Si tienes problemas que no puedes resolver con esta guía, revisa los logs detallados:

```bash
docker compose logs --tail=200 > logs.txt
```

Este archivo `logs.txt` contendrá información útil para diagnosticar el problema.

---

**Autor:** Manus AI  
**Versión:** 1.0  
**Última actualización:** Diciembre 2024
