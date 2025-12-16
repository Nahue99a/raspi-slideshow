import { useState, useRef, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  Upload, 
  Image, 
  Video, 
  Play, 
  Settings, 
  Monitor,
  Clock,
  Loader2,
  X,
  LogOut,
  Lock
} from "lucide-react";
import { Link, useLocation } from "wouter";

export default function Home() {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setLocation] = useLocation();

  // Check if logged in
  const { data: authStatus, isLoading: authLoading } = trpc.admin.isLoggedIn.useQuery();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && authStatus && !authStatus.isLoggedIn) {
      setLocation("/login");
    }
  }, [authStatus, authLoading, setLocation]);

  // Queries
  const { data: mediaFiles, refetch: refetchMedia } = trpc.media.list.useQuery();
  const { data: settings, refetch: refetchSettings } = trpc.settings.get.useQuery();

  // Mutations
  const uploadMutation = trpc.media.upload.useMutation({
    onSuccess: () => {
      refetchMedia();
      toast.success("Archivo subido correctamente");
    },
    onError: (error) => {
      if (error.message.includes("iniciar sesión")) {
        toast.error("Sesión expirada. Por favor inicia sesión nuevamente.");
        setLocation("/login");
      } else {
        toast.error(`Error al subir: ${error.message}`);
      }
    },
  });

  const updateMediaMutation = trpc.media.update.useMutation({
    onSuccess: () => {
      refetchMedia();
      toast.success("Archivo actualizado");
    },
    onError: (error) => {
      if (error.message.includes("iniciar sesión")) {
        setLocation("/login");
      }
    },
  });

  const deleteMediaMutation = trpc.media.delete.useMutation({
    onSuccess: () => {
      refetchMedia();
      toast.success("Archivo eliminado");
    },
    onError: (error) => {
      if (error.message.includes("iniciar sesión")) {
        setLocation("/login");
      }
    },
  });

  const updateSettingsMutation = trpc.settings.update.useMutation({
    onSuccess: () => {
      refetchSettings();
      toast.success("Configuración guardada");
    },
    onError: (error) => {
      if (error.message.includes("iniciar sesión")) {
        setLocation("/login");
      }
    },
  });

  const turnOnTvMutation = trpc.cec.turnOnTv.useMutation({
    onSuccess: () => {
      toast.success("Comando CEC enviado para encender TV");
    },
    onError: (error) => {
      if (error.message.includes("iniciar sesión")) {
        setLocation("/login");
      }
    },
  });

  const logoutMutation = trpc.admin.logout.useMutation({
    onSuccess: () => {
      toast.success("Sesión cerrada");
      setLocation("/login");
    },
  });

  // File upload handler
  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploading(true);
    
    for (const file of Array.from(files)) {
      const isPhoto = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      
      if (!isPhoto && !isVideo) {
        toast.error(`${file.name} no es una imagen ni un video`);
        continue;
      }

      try {
        // Read file as base64
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            // Remove data URL prefix
            const base64Data = result.split(",")[1];
            resolve(base64Data);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        await uploadMutation.mutateAsync({
          filename: file.name,
          fileType: isPhoto ? "photo" : "video",
          mimeType: file.type,
          fileData: base64,
          displayDuration: settings?.defaultPhotoDuration || 5,
        });
      } catch (error) {
        console.error("Upload error:", error);
      }
    }

    setUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [uploadMutation, settings?.defaultPhotoDuration]);

  // Drag and drop handlers
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFileUpload(e.dataTransfer.files);
  }, [handleFileUpload]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  // Don't render if not logged in (will redirect)
  if (!authStatus?.isLoggedIn) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-primary text-primary-foreground shadow-lg">
        <div className="container py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Monitor className="h-8 w-8" />
              <div>
                <h1 className="text-2xl font-bold">Raspberry Pi Slideshow</h1>
                <p className="text-sm opacity-90">Sube fotos y videos para mostrar en tu TV</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="secondary" 
                onClick={() => turnOnTvMutation.mutate()}
                disabled={turnOnTvMutation.isPending}
              >
                <Monitor className="h-4 w-4 mr-2" />
                Encender TV
              </Button>
              <Link href="/slideshow">
                <Button variant="secondary">
                  <Play className="h-4 w-4 mr-2" />
                  Ver Slideshow
                </Button>
              </Link>
              <Button 
                variant="secondary" 
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Salir
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container py-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Upload Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Upload Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5 text-primary" />
                  Subir Archivos
                </CardTitle>
                <CardDescription>
                  Arrastra y suelta fotos o videos, o haz clic para seleccionar
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className={`
                    relative border-2 border-dashed rounded-lg p-12 text-center transition-colors
                    ${dragActive 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50 hover:bg-muted/50"
                    }
                    ${uploading ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  `}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files)}
                  />
                  
                  {uploading ? (
                    <div className="flex flex-col items-center gap-4">
                      <Loader2 className="h-12 w-12 text-primary animate-spin" />
                      <p className="text-lg font-medium">Subiendo archivos...</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-4">
                      <div className="flex gap-4">
                        <div className="p-4 rounded-full bg-primary/10">
                          <Image className="h-8 w-8 text-primary" />
                        </div>
                        <div className="p-4 rounded-full bg-primary/10">
                          <Video className="h-8 w-8 text-primary" />
                        </div>
                      </div>
                      <div>
                        <p className="text-lg font-medium">
                          {dragActive ? "Suelta los archivos aquí" : "Arrastra fotos o videos"}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          o haz clic para seleccionar archivos
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Media List */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Image className="h-5 w-5 text-primary" />
                    Archivos ({mediaFiles?.length || 0})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!mediaFiles || mediaFiles.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Image className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No hay archivos subidos todavía</p>
                    <p className="text-sm">Sube fotos o videos para comenzar</p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                    {mediaFiles.map((file) => (
                      <div
                        key={file.id}
                        className="group relative rounded-lg overflow-hidden border bg-card shadow-sm"
                      >
                        {/* Preview */}
                        <div className="aspect-video bg-muted relative">
                          {file.fileType === "photo" ? (
                            <img
                              src={file.url}
                              alt={file.filename}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <video
                              src={file.url}
                              className="w-full h-full object-cover"
                              muted
                            />
                          )}
                          
                          {/* Type badge */}
                          <div className="absolute top-2 left-2 px-2 py-1 rounded bg-black/60 text-white text-xs flex items-center gap-1">
                            {file.fileType === "photo" ? (
                              <Image className="h-3 w-3" />
                            ) : (
                              <Video className="h-3 w-3" />
                            )}
                            {file.fileType === "photo" ? "Foto" : "Video"}
                          </div>

                          {/* Delete button */}
                          <button
                            onClick={() => deleteMediaMutation.mutate({ id: file.id })}
                            className="absolute top-2 right-2 p-1.5 rounded bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Info */}
                        <div className="p-3">
                          <p className="text-sm font-medium truncate" title={file.filename}>
                            {file.filename}
                          </p>
                          
                          {file.fileType === "photo" && (
                            <div className="mt-2 flex items-center gap-2">
                              <Clock className="h-4 w-4 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                {file.displayDuration}s
                              </span>
                              <Slider
                                value={[file.displayDuration]}
                                min={1}
                                max={60}
                                step={1}
                                className="flex-1"
                                onValueChange={([value]) => {
                                  updateMediaMutation.mutate({
                                    id: file.id,
                                    displayDuration: value,
                                  });
                                }}
                              />
                            </div>
                          )}

                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">
                              {(file.fileSize / 1024 / 1024).toFixed(2)} MB
                            </span>
                            <Switch
                              checked={file.isActive}
                              onCheckedChange={(checked) => {
                                updateMediaMutation.mutate({
                                  id: file.id,
                                  isActive: checked,
                                });
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Settings Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5 text-primary" />
                  Configuración
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Default Duration */}
                <div className="space-y-3">
                  <Label className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Duración por defecto (fotos)
                  </Label>
                  <div className="flex items-center gap-3">
                    <Slider
                      value={[settings?.defaultPhotoDuration || 5]}
                      min={1}
                      max={60}
                      step={1}
                      className="flex-1"
                      onValueChange={([value]) => {
                        updateSettingsMutation.mutate({
                          defaultPhotoDuration: value,
                        });
                      }}
                    />
                    <span className="text-sm font-medium w-12 text-right">
                      {settings?.defaultPhotoDuration || 5}s
                    </span>
                  </div>
                </div>

                {/* Auto-start on new content */}
                <div className="flex items-center justify-between">
                  <Label htmlFor="autoStart" className="flex items-center gap-2 cursor-pointer">
                    <Play className="h-4 w-4" />
                    Auto-iniciar con nuevo contenido
                  </Label>
                  <Switch
                    id="autoStart"
                    checked={settings?.autoStartOnNewContent ?? true}
                    onCheckedChange={(checked) => {
                      updateSettingsMutation.mutate({
                        autoStartOnNewContent: checked,
                      });
                    }}
                  />
                </div>

                {/* CEC Turn on TV */}
                <div className="flex items-center justify-between">
                  <Label htmlFor="cecTv" className="flex items-center gap-2 cursor-pointer">
                    <Monitor className="h-4 w-4" />
                    Encender TV con CEC
                  </Label>
                  <Switch
                    id="cecTv"
                    checked={settings?.cecTurnOnTv ?? true}
                    onCheckedChange={(checked) => {
                      updateSettingsMutation.mutate({
                        cecTurnOnTv: checked,
                      });
                    }}
                  />
                </div>

                {/* Shuffle */}
                <div className="flex items-center justify-between">
                  <Label htmlFor="shuffle" className="flex items-center gap-2 cursor-pointer">
                    Reproducción aleatoria
                  </Label>
                  <Switch
                    id="shuffle"
                    checked={settings?.shuffleOrder ?? false}
                    onCheckedChange={(checked) => {
                      updateSettingsMutation.mutate({
                        shuffleOrder: checked,
                      });
                    }}
                  />
                </div>

                {/* Transition Effect */}
                <div className="space-y-3">
                  <Label>Efecto de transición</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["fade", "slide", "none"] as const).map((effect) => (
                      <Button
                        key={effect}
                        variant={settings?.transitionEffect === effect ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          updateSettingsMutation.mutate({
                            transitionEffect: effect,
                          });
                        }}
                      >
                        {effect === "fade" ? "Fade" : effect === "slide" ? "Slide" : "Ninguno"}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Monitor className="h-5 w-5 text-primary" />
                  Acciones Rápidas
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/slideshow" className="block">
                  <Button className="w-full" size="lg">
                    <Play className="h-5 w-5 mr-2" />
                    Iniciar Slideshow
                  </Button>
                </Link>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => turnOnTvMutation.mutate()}
                  disabled={turnOnTvMutation.isPending}
                >
                  <Monitor className="h-4 w-4 mr-2" />
                  Encender TV (CEC)
                </Button>
              </CardContent>
            </Card>

            {/* Info Card */}
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 mb-2">
                  <Lock className="h-4 w-4 text-primary" />
                  <h3 className="font-semibold text-primary">Sesión Activa</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  Estás autenticado como administrador. El slideshow es público y puede verse sin iniciar sesión.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
