# Inicio Rápido - Raspberry Pi Slideshow

Guía resumida para usuarios que quieren instalar rápidamente. Para instrucciones detalladas, consulta [GUIA_INSTALACION.md](./GUIA_INSTALACION.md).

---

## Instalación en 5 Minutos

### 1. Conectar por SSH a tu Raspberry Pi

```bash
ssh pi@IP_DE_TU_RASPBERRY
```

### 2. Ejecutar el Instalador Automático

```bash
curl -fsSL https://raw.githubusercontent.com/tu-usuario/raspi-slideshow/main/scripts/install.sh | bash
```

O si ya tienes los archivos:

```bash
cd ~/raspi-slideshow
chmod +x scripts/install.sh
./scripts/install.sh
```

### 3. Cerrar Sesión y Volver a Entrar

```bash
logout
```

Vuelve a conectarte por SSH.

### 4. Iniciar la Aplicación

```bash
cd ~/raspi-slideshow
docker compose up -d
```

### 5. Acceder desde el Navegador

Abre `http://IP_DE_TU_RASPBERRY:3000` en cualquier dispositivo de tu red.

---

## Comandos Esenciales

```bash
# Iniciar
cd ~/raspi-slideshow && docker compose up -d

# Detener
cd ~/raspi-slideshow && docker compose down

# Ver logs
cd ~/raspi-slideshow && docker compose logs -f

# Reiniciar
cd ~/raspi-slideshow && docker compose restart

# Estado
cd ~/raspi-slideshow && docker compose ps
```

---

## Usando el Script de Control

Si instalaste con el instalador automático, puedes usar el script de control:

```bash
~/raspi-slideshow/scripts/slideshow-ctl.sh start    # Iniciar
~/raspi-slideshow/scripts/slideshow-ctl.sh stop     # Detener
~/raspi-slideshow/scripts/slideshow-ctl.sh status   # Ver estado
~/raspi-slideshow/scripts/slideshow-ctl.sh logs     # Ver logs
~/raspi-slideshow/scripts/slideshow-ctl.sh tv-on    # Encender TV
~/raspi-slideshow/scripts/slideshow-ctl.sh tv-off   # Apagar TV
```

---

## URLs de la Aplicación

| URL | Descripción |
|-----|-------------|
| `http://IP:3000/` | Panel de administración (requiere login) |
| `http://IP:3000/login` | Página de inicio de sesión |
| `http://IP:3000/slideshow` | Vista de reproducción (pública) |

---

## Credenciales por Defecto

Si no configuraste credenciales personalizadas:

- **Usuario:** `admin`
- **Contraseña:** `slideshow123`

**¡Cámbialas en producción!** Edita el archivo `.env` y reinicia.

---

## Solución Rápida de Problemas

**No puedo conectar a la interfaz web:**
```bash
docker compose ps          # Verificar que está corriendo
docker compose logs        # Ver errores
```

**La TV no responde a CEC:**
```bash
echo "scan" | cec-client -s -d 1    # Verificar conexión CEC
```

**Error de permisos con Docker:**
```bash
sudo usermod -aG docker $USER
logout                              # Cerrar sesión y volver a entrar
```

---

Para más detalles, consulta la [Guía de Instalación Completa](./GUIA_INSTALACION.md).
