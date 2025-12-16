#!/bin/bash
#
# Raspberry Pi Slideshow - Script de Control
# Uso: ./slideshow-ctl.sh [comando]
#
# Comandos disponibles:
#   start     - Iniciar el slideshow
#   stop      - Detener el slideshow
#   restart   - Reiniciar el slideshow
#   status    - Ver estado del servicio
#   logs      - Ver logs en tiempo real
#   update    - Actualizar la aplicación
#   backup    - Crear backup de la base de datos
#   tv-on     - Encender TV via CEC
#   tv-off    - Apagar TV via CEC
#   help      - Mostrar esta ayuda
#

set -e

# Colores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Directorio del proyecto
PROJECT_DIR="$HOME/raspi-slideshow"

# Funciones de utilidad
print_success() { echo -e "${GREEN}✓ $1${NC}"; }
print_warning() { echo -e "${YELLOW}⚠ $1${NC}"; }
print_error() { echo -e "${RED}✗ $1${NC}"; }
print_info() { echo -e "${BLUE}ℹ $1${NC}"; }

# Verificar que estamos en el directorio correcto
check_project_dir() {
    if [ ! -f "$PROJECT_DIR/docker-compose.yml" ]; then
        print_error "No se encontró docker-compose.yml en $PROJECT_DIR"
        exit 1
    fi
    cd "$PROJECT_DIR"
}

# Comandos
cmd_start() {
    print_info "Iniciando Raspberry Pi Slideshow..."
    check_project_dir
    docker compose up -d
    print_success "Slideshow iniciado"
    
    IP=$(hostname -I | awk '{print $1}')
    echo ""
    print_info "Accede desde: http://${IP}:3000"
}

cmd_stop() {
    print_info "Deteniendo Raspberry Pi Slideshow..."
    check_project_dir
    docker compose down
    print_success "Slideshow detenido"
}

cmd_restart() {
    print_info "Reiniciando Raspberry Pi Slideshow..."
    check_project_dir
    docker compose restart
    print_success "Slideshow reiniciado"
}

cmd_status() {
    check_project_dir
    echo ""
    print_info "Estado de los contenedores:"
    echo ""
    docker compose ps
    echo ""
    
    # Verificar si el servicio está corriendo
    if docker compose ps | grep -q "Up"; then
        IP=$(hostname -I | awk '{print $1}')
        print_success "El slideshow está corriendo"
        print_info "URL: http://${IP}:3000"
    else
        print_warning "El slideshow no está corriendo"
    fi
}

cmd_logs() {
    check_project_dir
    print_info "Mostrando logs (Ctrl+C para salir)..."
    echo ""
    docker compose logs -f --tail=100
}

cmd_update() {
    print_info "Actualizando Raspberry Pi Slideshow..."
    check_project_dir
    
    # Detener servicios
    print_info "Deteniendo servicios..."
    docker compose down
    
    # Actualizar desde git si es un repositorio
    if [ -d ".git" ]; then
        print_info "Actualizando desde repositorio..."
        git pull origin main
    fi
    
    # Reconstruir imagen
    print_info "Reconstruyendo imagen Docker..."
    docker compose build --no-cache
    
    # Iniciar servicios
    print_info "Iniciando servicios..."
    docker compose up -d
    
    print_success "Actualización completada"
}

cmd_backup() {
    check_project_dir
    
    BACKUP_DIR="$PROJECT_DIR/backups"
    BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
    
    mkdir -p "$BACKUP_DIR"
    
    print_info "Creando backup de la base de datos..."
    
    # Obtener credenciales del .env
    source .env
    
    docker compose exec -T db mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" slideshow > "$BACKUP_DIR/$BACKUP_FILE"
    
    if [ -f "$BACKUP_DIR/$BACKUP_FILE" ]; then
        # Comprimir backup
        gzip "$BACKUP_DIR/$BACKUP_FILE"
        print_success "Backup creado: $BACKUP_DIR/${BACKUP_FILE}.gz"
    else
        print_error "Error al crear backup"
        exit 1
    fi
}

cmd_tv_on() {
    print_info "Encendiendo TV via HDMI-CEC..."
    echo "on 0" | cec-client -s -d 1
    sleep 1
    echo "as" | cec-client -s -d 1
    print_success "Comando enviado"
}

cmd_tv_off() {
    print_info "Apagando TV via HDMI-CEC..."
    echo "standby 0" | cec-client -s -d 1
    print_success "Comando enviado"
}

cmd_help() {
    echo ""
    echo -e "${BLUE}Raspberry Pi Slideshow - Control${NC}"
    echo ""
    echo "Uso: $0 [comando]"
    echo ""
    echo "Comandos disponibles:"
    echo "  start     - Iniciar el slideshow"
    echo "  stop      - Detener el slideshow"
    echo "  restart   - Reiniciar el slideshow"
    echo "  status    - Ver estado del servicio"
    echo "  logs      - Ver logs en tiempo real"
    echo "  update    - Actualizar la aplicación"
    echo "  backup    - Crear backup de la base de datos"
    echo "  tv-on     - Encender TV via CEC"
    echo "  tv-off    - Apagar TV via CEC"
    echo "  help      - Mostrar esta ayuda"
    echo ""
}

# Procesar comando
case "${1:-help}" in
    start)
        cmd_start
        ;;
    stop)
        cmd_stop
        ;;
    restart)
        cmd_restart
        ;;
    status)
        cmd_status
        ;;
    logs)
        cmd_logs
        ;;
    update)
        cmd_update
        ;;
    backup)
        cmd_backup
        ;;
    tv-on)
        cmd_tv_on
        ;;
    tv-off)
        cmd_tv_off
        ;;
    help|--help|-h)
        cmd_help
        ;;
    *)
        print_error "Comando desconocido: $1"
        cmd_help
        exit 1
        ;;
esac
