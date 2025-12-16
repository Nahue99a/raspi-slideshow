#!/bin/bash
# Script de control HDMI-CEC para Raspberry Pi Slideshow
# Uso: ./cec-control.sh [comando]
# Comandos: on, off, active, status

set -e

CEC_CLIENT="cec-client"

# Verificar si cec-client está instalado
if ! command -v $CEC_CLIENT &> /dev/null; then
    echo "Error: cec-client no está instalado"
    echo "Instalar con: sudo apt-get install cec-utils"
    exit 1
fi

# Función para enviar comando CEC
send_cec_command() {
    echo "$1" | $CEC_CLIENT -s -d 1
}

case "$1" in
    on|encender)
        echo "Encendiendo TV..."
        send_cec_command "on 0"
        echo "TV encendida"
        ;;
    off|apagar|standby)
        echo "Apagando TV (standby)..."
        send_cec_command "standby 0"
        echo "TV en standby"
        ;;
    active|activar)
        echo "Estableciendo Raspberry Pi como fuente activa..."
        send_cec_command "as"
        echo "Raspberry Pi es ahora la fuente activa"
        ;;
    status|estado)
        echo "Consultando estado del dispositivo CEC..."
        echo "pow 0" | $CEC_CLIENT -s -d 1 | grep -i "power status"
        ;;
    scan|escanear)
        echo "Escaneando dispositivos CEC..."
        echo "scan" | $CEC_CLIENT -s -d 1
        ;;
    volume-up|subir-volumen)
        echo "Subiendo volumen..."
        send_cec_command "volup"
        ;;
    volume-down|bajar-volumen)
        echo "Bajando volumen..."
        send_cec_command "voldown"
        ;;
    mute|silenciar)
        echo "Silenciando..."
        send_cec_command "mute"
        ;;
    help|ayuda|*)
        echo "Script de control HDMI-CEC para Raspberry Pi Slideshow"
        echo ""
        echo "Uso: $0 [comando]"
        echo ""
        echo "Comandos disponibles:"
        echo "  on, encender      - Encender la TV"
        echo "  off, apagar       - Apagar la TV (standby)"
        echo "  active, activar   - Establecer Raspberry Pi como fuente HDMI activa"
        echo "  status, estado    - Consultar estado de la TV"
        echo "  scan, escanear    - Escanear dispositivos CEC conectados"
        echo "  volume-up         - Subir volumen"
        echo "  volume-down       - Bajar volumen"
        echo "  mute, silenciar   - Silenciar/desilenciar"
        echo "  help, ayuda       - Mostrar esta ayuda"
        ;;
esac
