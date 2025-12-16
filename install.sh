#!/bin/bash
#
# Raspberry Pi Slideshow - Script de Instalación
# Este script instala todas las dependencias necesarias en tu Raspberry Pi
#
# Uso: curl -fsSL https://raw.githubusercontent.com/tu-usuario/raspi-slideshow/main/scripts/install.sh | bash
# O ejecutar localmente: chmod +x install.sh && ./install.sh
#

set -e

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Funciones de utilidad
print_header() {
    echo -e "\n${BLUE}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  $1${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════════${NC}\n"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ $1${NC}"
}

# Verificar que estamos en una Raspberry Pi
check_raspberry_pi() {
    print_header "Verificando sistema"
    
    if [ -f /proc/device-tree/model ]; then
        MODEL=$(cat /proc/device-tree/model)
        print_success "Detectado: $MODEL"
    else
        print_warning "No se pudo detectar el modelo de Raspberry Pi"
        print_info "Continuando de todos modos..."
    fi
    
    # Verificar arquitectura
    ARCH=$(uname -m)
    print_info "Arquitectura: $ARCH"
    
    if [[ "$ARCH" != "armv7l" && "$ARCH" != "aarch64" ]]; then
        print_warning "Arquitectura no es ARM. Este script está optimizado para Raspberry Pi."
        read -p "¿Deseas continuar de todos modos? (s/n): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Ss]$ ]]; then
            exit 1
        fi
    fi
}

# Actualizar sistema
update_system() {
    print_header "Actualizando sistema operativo"
    
    print_info "Actualizando lista de paquetes..."
    sudo apt update
    
    print_info "Actualizando paquetes instalados..."
    sudo apt upgrade -y
    
    print_success "Sistema actualizado"
}

# Instalar Docker
install_docker() {
    print_header "Instalando Docker"
    
    if command -v docker &> /dev/null; then
        DOCKER_VERSION=$(docker --version)
        print_success "Docker ya está instalado: $DOCKER_VERSION"
    else
        print_info "Descargando e instalando Docker..."
        curl -fsSL https://get.docker.com -o get-docker.sh
        sudo sh get-docker.sh
        rm get-docker.sh
        
        print_info "Agregando usuario al grupo docker..."
        sudo usermod -aG docker $USER
        
        print_success "Docker instalado correctamente"
        print_warning "Necesitarás cerrar sesión y volver a entrar para usar Docker sin sudo"
    fi
}

# Instalar Docker Compose
install_docker_compose() {
    print_header "Verificando Docker Compose"
    
    if docker compose version &> /dev/null; then
        COMPOSE_VERSION=$(docker compose version --short)
        print_success "Docker Compose ya está instalado: $COMPOSE_VERSION"
    else
        print_info "Instalando Docker Compose plugin..."
        sudo apt install -y docker-compose-plugin
        print_success "Docker Compose instalado"
    fi
}

# Instalar cec-utils
install_cec_utils() {
    print_header "Instalando cec-utils (control HDMI-CEC)"
    
    if command -v cec-client &> /dev/null; then
        print_success "cec-utils ya está instalado"
    else
        print_info "Instalando cec-utils..."
        sudo apt install -y cec-utils
        print_success "cec-utils instalado"
    fi
}

# Configurar permisos CEC
configure_cec_permissions() {
    print_header "Configurando permisos CEC"
    
    # Agregar usuario al grupo video
    if groups $USER | grep -q '\bvideo\b'; then
        print_success "Usuario ya está en el grupo video"
    else
        print_info "Agregando usuario al grupo video..."
        sudo usermod -aG video $USER
        print_success "Usuario agregado al grupo video"
    fi
    
    # Crear regla udev
    UDEV_RULE="/etc/udev/rules.d/99-cec.rules"
    if [ -f "$UDEV_RULE" ]; then
        print_success "Regla udev ya existe"
    else
        print_info "Creando regla udev para CEC..."
        echo 'SUBSYSTEM=="vchiq", GROUP="video", MODE="0660"' | sudo tee $UDEV_RULE > /dev/null
        sudo udevadm control --reload-rules
        sudo udevadm trigger
        print_success "Regla udev creada"
    fi
}

# Clonar o actualizar repositorio
setup_project() {
    print_header "Configurando proyecto"
    
    PROJECT_DIR="$HOME/raspi-slideshow"
    
    if [ -d "$PROJECT_DIR" ]; then
        print_info "Directorio del proyecto ya existe"
        read -p "¿Deseas actualizar el proyecto existente? (s/n): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Ss]$ ]]; then
            cd "$PROJECT_DIR"
            git pull origin main 2>/dev/null || print_warning "No se pudo actualizar desde git"
        fi
    else
        print_info "Clonando repositorio..."
        # Si no hay repositorio git, crear directorio
        mkdir -p "$PROJECT_DIR"
        print_success "Directorio del proyecto creado en $PROJECT_DIR"
    fi
}

# Crear archivo de configuración
create_env_file() {
    print_header "Configurando variables de entorno"
    
    ENV_FILE="$HOME/raspi-slideshow/.env"
    
    if [ -f "$ENV_FILE" ]; then
        print_warning "Archivo .env ya existe"
        read -p "¿Deseas sobrescribirlo? (s/n): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Ss]$ ]]; then
            print_info "Manteniendo configuración existente"
            return
        fi
    fi
    
    # Generar secretos aleatorios
    JWT_SECRET=$(openssl rand -base64 32)
    MYSQL_ROOT_PASS=$(openssl rand -base64 16 | tr -dc 'a-zA-Z0-9')
    MYSQL_PASS=$(openssl rand -base64 16 | tr -dc 'a-zA-Z0-9')
    
    # Solicitar credenciales de admin
    echo ""
    print_info "Configuración de credenciales de administrador"
    echo ""
    
    read -p "Usuario administrador [admin]: " ADMIN_USER
    ADMIN_USER=${ADMIN_USER:-admin}
    
    while true; do
        read -s -p "Contraseña administrador: " ADMIN_PASS
        echo
        if [ -z "$ADMIN_PASS" ]; then
            print_error "La contraseña no puede estar vacía"
        else
            read -s -p "Confirmar contraseña: " ADMIN_PASS_CONFIRM
            echo
            if [ "$ADMIN_PASS" = "$ADMIN_PASS_CONFIRM" ]; then
                break
            else
                print_error "Las contraseñas no coinciden"
            fi
        fi
    done
    
    # Crear archivo .env
    cat > "$ENV_FILE" << EOF
# Raspberry Pi Slideshow - Configuración
# Generado automáticamente el $(date)

# Base de datos
DATABASE_URL=mysql://slideshow:${MYSQL_PASS}@db:3306/slideshow
MYSQL_ROOT_PASSWORD=${MYSQL_ROOT_PASS}
MYSQL_PASSWORD=${MYSQL_PASS}
MYSQL_DATABASE=slideshow
MYSQL_USER=slideshow

# Seguridad
JWT_SECRET=${JWT_SECRET}

# Autenticación de administrador
ADMIN_USERNAME=${ADMIN_USER}
ADMIN_PASSWORD=${ADMIN_PASS}

# Servidor
PORT=3000
NODE_ENV=production
EOF
    
    chmod 600 "$ENV_FILE"
    print_success "Archivo .env creado con credenciales seguras"
}

# Crear servicio systemd
create_systemd_service() {
    print_header "Configurando inicio automático"
    
    SERVICE_FILE="/etc/systemd/system/raspi-slideshow.service"
    
    if [ -f "$SERVICE_FILE" ]; then
        print_warning "Servicio systemd ya existe"
        read -p "¿Deseas sobrescribirlo? (s/n): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Ss]$ ]]; then
            return
        fi
    fi
    
    print_info "Creando servicio systemd..."
    
    sudo tee "$SERVICE_FILE" > /dev/null << EOF
[Unit]
Description=Raspberry Pi Slideshow Server
Requires=docker.service
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$HOME/raspi-slideshow
ExecStart=/usr/bin/docker compose up -d
ExecStop=/usr/bin/docker compose down
ExecReload=/usr/bin/docker compose restart
User=$USER
Group=docker
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
    
    sudo systemctl daemon-reload
    sudo systemctl enable raspi-slideshow.service
    
    print_success "Servicio systemd creado y habilitado"
}

# Mostrar resumen final
show_summary() {
    print_header "¡Instalación completada!"
    
    IP_ADDRESS=$(hostname -I | awk '{print $1}')
    
    echo -e "${GREEN}La instalación se ha completado correctamente.${NC}"
    echo ""
    echo -e "Próximos pasos:"
    echo -e "  ${BLUE}1.${NC} Cierra sesión y vuelve a entrar (para aplicar permisos de Docker)"
    echo -e "  ${BLUE}2.${NC} Ve al directorio del proyecto:"
    echo -e "     ${YELLOW}cd ~/raspi-slideshow${NC}"
    echo -e "  ${BLUE}3.${NC} Inicia la aplicación:"
    echo -e "     ${YELLOW}docker compose up -d${NC}"
    echo -e "  ${BLUE}4.${NC} Accede desde tu navegador:"
    echo -e "     ${YELLOW}http://${IP_ADDRESS}:3000${NC}"
    echo ""
    echo -e "Comandos útiles:"
    echo -e "  ${YELLOW}sudo systemctl start raspi-slideshow${NC}   - Iniciar servicio"
    echo -e "  ${YELLOW}sudo systemctl stop raspi-slideshow${NC}    - Detener servicio"
    echo -e "  ${YELLOW}sudo systemctl restart raspi-slideshow${NC} - Reiniciar servicio"
    echo -e "  ${YELLOW}sudo systemctl status raspi-slideshow${NC}  - Ver estado"
    echo -e "  ${YELLOW}docker compose logs -f${NC}                 - Ver logs en tiempo real"
    echo ""
    echo -e "${GREEN}¡Disfruta tu slideshow!${NC}"
}

# Función principal
main() {
    clear
    echo -e "${RED}"
    echo "  ____                  _                       ____  _ "
    echo " |  _ \ __ _ ___ _ __  | |__   ___ _ __ _ __ _ _|  _ \(_)"
    echo " | |_) / _\` / __| '_ \ | '_ \ / _ \ '__| '__| | | |_) | |"
    echo " |  _ < (_| \__ \ |_) || |_) |  __/ |  | |  | | |  __/| |"
    echo " |_| \_\__,_|___/ .__/ |_.__/ \___|_|  |_|  |_| |_|   |_|"
    echo "                |_|                                      "
    echo -e "${NC}"
    echo -e "${BLUE}        Slideshow Server - Instalador${NC}"
    echo ""
    
    check_raspberry_pi
    update_system
    install_docker
    install_docker_compose
    install_cec_utils
    configure_cec_permissions
    setup_project
    create_env_file
    create_systemd_service
    show_summary
}

# Ejecutar
main "$@"
