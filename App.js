import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  Image,
  Platform
} from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import * as FileSystem from 'expo-file-system';
import * as XLSX from 'xlsx';

// Importaciones con manejo de errores para evitar crashes
let ImagePicker;
let AsyncStorage;
let MediaLibrary;
let Print;
let Sharing;

try {
  ImagePicker = require('expo-image-picker');
} catch (e) {
  console.log('expo-image-picker no disponible');
}

try {
  AsyncStorage = require('@react-native-async-storage/async-storage').default;
} catch (e) {
  console.log('@react-native-async-storage/async-storage no disponible');
}

try {
  FileSystem = require('expo-file-system/legacy');
} catch (e) {
  console.log('expo-file-system no disponible');
}

try {
  Print = require('expo-print');
} catch (e) {
  console.log('expo-print no disponible');
}

try {
  Sharing = require('expo-sharing');
} catch (e) {
  console.log('expo-sharing no disponible');
}

export default function App() {
  const [currentSide, setCurrentSide] = useState(1);
  const [fotos, setFotos] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [mostrarHistorial, setMostrarHistorial] = useState(false);
  const [generandoPDF, setGenerandoPDF] = useState(false);
  const [tarjetasSeleccionadas, setTarjetasSeleccionadas] = useState([]);
  
  // Cargar historial al iniciar la app
  useEffect(() => {
    cargarHistorial();
    solicitarPermisos();
  }, []);

  // Solicitar permisos al iniciar
  const solicitarPermisos = async () => {
    if (!MediaLibrary) return;
    
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Se necesitan permisos para guardar archivos');
      }
    } catch (error) {
      console.error('Error solicitando permisos:', error);
    }
  };

  // Función para formatear fecha en DD-MM-YY
  const formatFecha = () => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear()).slice(-2);
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${day}-${month}-${year} ${hours}:${minutes}`;
  };

  const [formData, setFormData] = useState({
    emitidaPor: '',
    cargo: '',
    fecha: formatFecha(),
    areaSitio: '',
    empresa: '',
    actividadAuditada: '',
    tipoDesvios: {
      accionInseguro: false,
      condicionInsegura: false,
      comportamiento: false,
      seguridadVial: false,
      condicionAmbiental: false,
      aspectosPositivos: false
    },
    areaTareaObservada: '',
    accionTomada: '',
    categoria: '',
    notificadoA: ''
  });

  const [reglasIncumplidas, setReglasIncumplidas] = useState({
    analisisRiesgo: false,
    unoEps: false,
    suspendoTareasInseguras: false,
    trabajoSeguroQuimicos: false,
    aplicoSenalVial: false,
    trabajoSinDistracciones: false,
    trabajoAlturas: false,
    bloqueoEtiqueto: false,
    trabajoEspaciosConfinados: false,
    prevengoRiesgoCalientes: false,
    prevengoMecanicos: false,
    prevengoRiesgoCargas: false
  });

  const categorias = [
    'ELEMENTOS DE PROTECCIÓN PERSONAL',
    'ERGONOMÍA',
    'USO DE HERRAMIENTAS Y EQUIPOS',
    'SEGURIDAD VIAL',
    'ORDEN Y ASEO',
    'MEDIO AMBIENTE',
    'SEÑALIZACIÓN',
    'SUSTANCIAS QUÍMICAS',
    'PROCEDIMIENTOS Y DOCUMENTOS NO SEGUIDOS',
    'REACCIÓN DE PERSONAS',
    'INSTALAC/INFRAESTRUCTURA',
    'OTRA'
  ];

  // ALMACENAMIENTO LOCAL
  const STORAGE_KEY = 'tarjetas_observacion';

  const cargarHistorial = async () => {
    if (!AsyncStorage) return;
    
    try {
      const historialGuardado = await AsyncStorage.getItem(STORAGE_KEY);
      if (historialGuardado) {
        setHistorial(JSON.parse(historialGuardado));
      }
    } catch (error) {
      console.error('Error cargando historial:', error);
    }
  };

  const guardarTarjeta = async (tarjeta) => {
    if (!AsyncStorage) return false;
    
    try {
      const nuevoHistorial = [...historial, { ...tarjeta, id: Date.now().toString() }];
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nuevoHistorial));
      setHistorial(nuevoHistorial);
      return true;
    } catch (error) {
      console.error('Error guardando tarjeta:', error);
      return false;
    }
  };

  const eliminarTarjeta = async (id) => {
    if (!AsyncStorage) return;
    
    try {
      const nuevoHistorial = historial.filter(item => item.id !== id);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nuevoHistorial));
      setHistorial(nuevoHistorial);
      Alert.alert('Éxito', 'Tarjeta eliminada del historial');
    } catch (error) {
      console.error('Error eliminando tarjeta:', error);
      Alert.alert('Error', 'No se pudo eliminar la tarjeta');
    }
  };

  // 🔍 FUNCIÓN DE DEBUG PARA VERIFICAR FOTOS
  const debugFotos = async () => {
    console.log('\n=== 🐛 DEBUG DE FOTOS ===');
    console.log('Total fotos:', fotos.length);
    
    for (let i = 0; i < fotos.length; i++) {
      console.log(`\n📸 Foto ${i + 1}:`);
      console.log('URI:', fotos[i].uri);
      console.log('Tipo URI:', typeof fotos[i].uri);
      
      // Verificar si el archivo existe
      if (FileSystem) {
        try {
          const fileInfo = await FileSystem.getInfoAsync(fotos[i].uri);
          console.log('Existe:', fileInfo.exists);
          console.log('Tamaño:', fileInfo.size);
          console.log('Es directorio:', fileInfo.isDirectory);
        } catch (error) {
          console.log('Error verificando archivo:', error);
        }
      }
    }
    console.log('=== FIN DEBUG ===\n');
  };

  // ✅ FUNCIÓN CON MÁS DIAGNÓSTICO DETALLADO
const convertirFotoABase64 = async (fotoUri) => {
  if (!FileSystem) {
    console.log('❌ FileSystem no disponible');
    return null;
  }
  
  try {
    console.log(`\n=== 🔍 DIAGNÓSTICO DETALLADO FOTO ===`);
    console.log(`📍 URI recibida: ${fotoUri}`);
    console.log(`📋 Tipo de URI: ${typeof fotoUri}`);
    
    // 1. Verificar que el archivo existe
    console.log('🔎 Verificando existencia del archivo...');
    const fileInfo = await FileSystem.getInfoAsync(fotoUri);
    console.log('📁 Info del archivo:', JSON.stringify(fileInfo));
    
    if (!fileInfo.exists) {
      console.log('❌ El archivo no existe según FileSystem');
      return null;
    }

    console.log('✅ Archivo existe, procediendo...');

    // 2. EN DISPOSITIVO REAL: Copiar el archivo a un lugar accesible
    let uriAccesible = fotoUri;
    
    // Si es una URI de contenido de Android, necesitamos copiar el archivo
    if (fotoUri.startsWith('content://')) {
      console.log('📱 Detectada URI de contenido Android, copiando archivo...');
      
      const nombreArchivo = `foto_temp_${Date.now()}.jpg`;
      const nuevoPath = `${FileSystem.cacheDirectory}${nombreArchivo}`;
      console.log(`🎯 Ruta destino: ${nuevoPath}`);
      
      try {
        console.log('🔄 Iniciando copia del archivo...');
        await FileSystem.copyAsync({
          from: fotoUri,
          to: nuevoPath
        });
        
        uriAccesible = nuevoPath;
        console.log('✅ Archivo copiado exitosamente');
        console.log(`📍 Nueva URI: ${uriAccesible}`);
      } catch (copyError) {
        console.log('❌ Error copiando archivo:', copyError);
        console.log('📋 Detalles del error:', JSON.stringify(copyError));
        return null;
      }
    } else {
      console.log('📱 URI no es de contenido Android, usando directamente');
    }

    // 3. Leer como base64
    console.log('📖 Intentando leer archivo como base64...');
    console.log(`📍 Leyendo desde: ${uriAccesible}`);
    
    const base64 = await FileSystem.readAsStringAsync(uriAccesible, {
      encoding: FileSystem.EncodingType.Base64,
    });

    console.log(`📊 Longitud base64: ${base64?.length || 0} caracteres`);

    // 4. Validar base64
    if (!base64 || base64.length < 100) {
      console.log('❌ Base64 inválido o muy corto');
      if (base64) {
        console.log(`📏 Longitud: ${base64.length} (mínimo requerido: 100)`);
      } else {
        console.log('📏 Base64 es null o undefined');
      }
      return null;
    }

    console.log(`✅ Base64 obtenido exitosamente: ${base64.length} caracteres`);
    console.log('=== FIN DIAGNÓSTICO ===\n');
    
    return base64;

  } catch (error) {
    console.error('💥 ERROR CRÍTICO convirtiendo foto:');
    console.error('📋 Mensaje:', error.message);
    console.error('🔧 Stack:', error.stack);
    console.error('📁 Tipo de error:', typeof error);
    console.log('=== FIN ERROR ===\n');
    return null;
  }
};

  // ✅ FUNCIÓN OPTIMIZADA PARA PROCESAR FOTOS
  const procesarFotosParaPDF = async (fotosUris) => {
    console.log(`\n📸 PROCESANDO ${fotosUris?.length || 0} FOTOS`);
    
    if (!fotosUris || fotosUris.length === 0) {
      return {
        fotosHTML: '<div class="value">No hay fotos adjuntas</div>',
        fotosBase64: []
      };
    }

    try {
      const fotosHTMLArray = [];
      const fotosBase64Array = [];
      
      // Procesar cada foto individualmente
      for (let i = 0; i < fotosUris.length; i++) {
        console.log(`\n🔄 Procesando foto ${i + 1}/${fotosUris.length}`);
        
        const base64 = await convertirFotoABase64(fotosUris[i]);
        
        if (base64) {
          console.log(`✅ Foto ${i + 1} convertida exitosamente`);
          
          // Agregar al array de base64
          fotosBase64Array.push(base64);
          
          // Crear HTML para esta foto
          const fotoHTML = `
            <div class="foto-container">
              <div class="label">Foto ${i + 1}:</div>
              <img 
                src="data:image/jpeg;base64,${base64}" 
                style="max-width: 100%; height: auto; max-height: 250px; border: 2px solid #1a237e; border-radius: 8px; margin: 10px 0;" 
                alt="Foto de observación ${i + 1}"
                onerror="console.log('Error cargando foto ${i + 1}')"
              />
            </div>
          `;
          fotosHTMLArray.push(fotoHTML);
        } else {
          console.log(`❌ Foto ${i + 1} falló en conversión`);
          fotosHTMLArray.push(`
            <div class="foto-container">
              <div class="label">Foto ${i + 1}:</div>
              <div style="color: #d32f2f; padding: 10px; text-align: center; border: 1px dashed #d32f2f;">
                ❌ Error cargando foto
              </div>
            </div>
          `);
        }
      }

      return {
        fotosHTML: fotosHTMLArray.join(''),
        fotosBase64: fotosBase64Array
      };

    } catch (error) {
      console.error('💥 Error en procesamiento de fotos:', error);
      return {
        fotosHTML: '<div class="value">Error procesando fotos para PDF</div>',
        fotosBase64: []
      };
    }
  };

  // ✅ GENERACIÓN DE CONTENIDO PDF OPTIMIZADA
  const generarContenidoPDFConFotos = async (tarjetaData) => {
    console.log('🔧 Iniciando generación de contenido PDF...');
    
    // Procesar fotos primero
    const { fotosHTML, fotosBase64 } = await procesarFotosParaPDF(tarjetaData.fotos);
    
    console.log('🎨 Generando HTML del PDF...');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { 
            font-family: Arial, sans-serif; 
            margin: 15px; 
            font-size: 12px;
            line-height: 1.4;
          }
          .header { 
            background-color: #1a237e; 
            color: white; 
            padding: 15px; 
            text-align: center; 
            margin-bottom: 20px;
            border-radius: 5px;
          }
          .section { 
            margin-bottom: 15px; 
            border: 1px solid #ddd; 
            padding: 12px; 
            border-radius: 5px;
          }
          .two-column { 
            display: flex; 
            justify-content: space-between; 
            margin-bottom: 15px;
          }
          .column { 
            flex: 1; 
            margin: 0 8px; 
          }
          .label { 
            font-weight: bold; 
            margin-bottom: 3px; 
            color: #333;
            font-size: 11px;
          }
          .value { 
            margin-bottom: 8px; 
            padding: 5px;
            background-color: #f9f9f9;
            border-radius: 3px;
            min-height: 20px;
          }
          .checkbox-item { 
            margin-bottom: 3px; 
            padding: 2px 5px;
          }
          .selected { 
            background-color: #e3f2fd; 
            padding: 3px 6px; 
            border-radius: 3px;
            font-weight: bold;
          }
          .page-break {
            page-break-before: always;
            margin-top: 30px;
          }
          .footer {
            text-align: center;
            margin-top: 20px;
            padding: 15px;
            background-color: #f5f5f5;
            border-radius: 5px;
          }
          .warning {
            color: #d32f2f;
            font-weight: bold;
            font-size: 14px;
            margin: 8px 0;
          }
          .company {
            color: #1a237e;
            font-weight: bold;
            font-size: 16px;
            margin: 8px 0;
          }
          .foto-container {
            margin: 10px 0;
            text-align: center;
          }
          img {
            max-width: 100%;
            height: auto;
            max-height: 250px;
            border: 2px solid #1a237e;
            border-radius: 8px;
            margin: 10px 0;
          }
        </style>
      </head>
      <body>
        <!-- LADO 1 -->
        <div class="header">
          <h1 style="margin: 0; font-size: 18px;">TOR</h1>
          <h2 style="margin: 0; font-size: 16px;">TARJETA DE OBSERVACION DE RIESGO</h2>
        </div>

        <div class="two-column">
          <div class="column">
            <div class="label">EMITIDA POR:</div>
            <div class="value">${tarjetaData.emitidaPor || 'No especificado'}</div>

            <div class="label">FECHA:</div>
            <div class="value">${tarjetaData.fecha}</div>

            <div class="label">EMPRESA:</div>
            <div class="value">${tarjetaData.empresa || 'No especificado'}</div>
          </div>

          <div class="column">
            <div class="label">CARGO:</div>
            <div class="value">${tarjetaData.cargo || 'No especificado'}</div>

            <div class="label">AREA SITIO:</div>
            <div class="value">${tarjetaData.areaSitio || 'No especificado'}</div>
          </div>
        </div>

        <div class="section">
          <div class="label">ACTIVIDAD AUDITADA:</div>
          <div class="value">${tarjetaData.actividadAuditada || 'No especificada'}</div>
        </div>

        <div class="section">
          <div class="label">TIPO DE DESVÍOS:</div>
          ${Object.entries(tarjetaData.tipoDesvios).map(([key, value]) => 
            value ? `<div class="checkbox-item">• ${key.replace(/([A-Z])/g, ' $1').toUpperCase()}</div>` : ''
          ).join('') || '<div class="value">No se seleccionaron desvíos</div>'}
        </div>

        <div class="section">
          <div class="label">AREA / TAREA OBSERVADA:</div>
          <div class="value">${tarjetaData.areaTareaObservada || 'No especificada'}</div>
        </div>

        <div class="section">
          <div class="label">ACCIÓN TOMADA:</div>
          <div class="value">${tarjetaData.accionTomada || 'No especificada'}</div>
        </div>

        <div class="section">
          <div class="label">FOTOS DE LA OBSERVACIÓN:</div>
          ${fotosHTML}
        </div>

        <div class="page-break"></div>

        <!-- LADO 2 -->
        <div class="header">
          <h1 style="margin: 0; font-size: 18px;">TOR</h1>
          <h2 style="margin: 0; font-size: 16px;">TARJETA DE OBSERVACION DE RIESGO - LADO 2</h2>
        </div>

        <div class="section">
          <div class="label">CATEGORÍA:</div>
          <div class="value selected">${tarjetaData.categoria || 'No especificada'}</div>
        </div>

        <div class="section">
          <div class="label">REGLAS SALVAVIDA INCUMPLIDAS:</div>
          ${Object.entries(tarjetaData.reglasIncumplidas).map(([key, value]) => 
            value ? `<div class="checkbox-item">• ${key.replace(/([A-Z])/g, ' $1').toUpperCase()}</div>` : ''
          ).join('') || '<div class="value">No se seleccionaron reglas incumplidas</div>'}
        </div>

        <div class="section">
          <div class="label">SE NOTIFICA A:</div>
          <div class="value">${tarjetaData.notificadoA || 'No especificado'}</div>
        </div>

        <div class="footer">
          <div>Libre de Incidentes y Daños en un Entorno de Responsabilidad</div>
          <div class="warning">EL TRABAJO PUEDE PARAR, TU VIDA NO</div>
          <div class="company">Confipetrol</div>
          <div>${tarjetaData.fecha}</div>
        </div>
      </body>
      </html>
    `;
  };

  // ✅ FUNCIÓN SIMPLIFICADA PARA GENERAR SOLO PDF
  const generarYGuardarPDF = async (tarjetaData) => {
    if (!Print || !Sharing) {
      throw new Error('Funcionalidad de PDF no disponible');
    }

    setGenerandoPDF(true);
    
    try {
      console.log('🚀 Iniciando generación de PDF...');
      
      // 1. Generar contenido HTML con fotos
      const contenidoHTML = await generarContenidoPDFConFotos(tarjetaData);
      
      // 2. Crear PDF
      console.log('📄 Creando archivo PDF...');
      const { uri } = await Print.printToFileAsync({
        html: contenidoHTML,
        base64: false
      });
      
      console.log('✅ PDF creado exitosamente:', uri);
      
      // 3. Compartir PDF
      const puedeCompartir = await Sharing.isAvailableAsync();
      if (puedeCompartir) {
        console.log('📤 Compartiendo PDF...');
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Guardar Tarjeta de Observación',
          UTI: 'com.adobe.pdf'
        });
      } else {
        console.log('❌ Sharing no disponible');
      }
      
      return {
        success: true,
        pdfUri: uri,
        message: 'PDF generado y listo para guardar'
      };
      
    } catch (error) {
      console.error('❌ Error generando PDF:', error);
      return {
        success: false,
        error: error.message,
        message: 'Error al generar el PDF'
      };
    } finally {
      setGenerandoPDF(false);
    }
  };

  // ✅ FUNCIÓN MEJORADA PARA MOSTRAR RESULTADOS
  const mostrarResultadoGuardado = (resultado, tarjetaData) => {
    let mensaje = '✅ **Tarjeta guardada en historial**\n\n';
    
    if (resultado.success) {
      mensaje += '📄 **PDF generado correctamente**\n';
      mensaje += '🎉 **¡Proceso completado exitosamente!**';
    } else {
      mensaje += '❌ **Error generando PDF**\n\n';
      mensaje += `   ${resultado.message}\n\n`;
      mensaje += '💡 **Solución:** La tarjeta se guardó correctamente. Puedes intentar generar el PDF más tarde desde el historial.';
    }

    Alert.alert(
      resultado.success ? 'Éxito' : 'Aviso',
      mensaje,
      [
        {
          text: 'Limpiar y Continuar',
          onPress: () => limpiarFormulario()
        },
        {
          text: 'Ver Historial',
          onPress: () => setMostrarHistorial(true)
        }
      ]
    );
  };

  // ✅ FUNCIÓN PRINCIPAL DE GUARDADO - CON DEBUG
  const guardarTarjetaCompleta = async () => {
    if (!formData.emitidaPor || !formData.actividadAuditada) {
      Alert.alert('Campos requeridos', 'Por favor complete los campos obligatorios: Emitida Por y Actividad Auditada');
      return;
    }

    if (generandoPDF) {
      Alert.alert('Espere', 'Ya se está generando un PDF, por favor espere...');
      return;
    }

    try {
      // 🔍 DEBUG: Verificar estado de fotos antes de proceder
      await debugFotos();

      // 1. PREPARAR DATOS
      const tarjetaData = {
        ...formData,
        reglasIncumplidas,
        fotos: fotos.map(foto => foto.uri),
        fecha: formatFecha(),
        id: Date.now().toString()
      };

      console.log('📊 Datos preparados para PDF:', {
        totalFotos: tarjetaData.fotos.length,
        URIs: tarjetaData.fotos
      });

      // 2. GUARDAR EN HISTORIAL LOCAL
      const guardadoLocal = await guardarTarjeta(tarjetaData);
      
      if (!guardadoLocal) {
        Alert.alert('Error', 'No se pudo guardar la tarjeta localmente');
        return;
      }

      // 3. GENERAR PDF
      let resultadoPDF;
      try {
        resultadoPDF = await generarYGuardarPDF(tarjetaData);
      } catch (pdfError) {
        console.error('Error capturado en PDF:', pdfError);
        resultadoPDF = {
          success: false,
          error: pdfError.message,
          message: 'Error inesperado generando PDF'
        };
      }

      // 4. MOSTRAR RESULTADO FINAL
      mostrarResultadoGuardado(resultadoPDF, tarjetaData);

    } catch (error) {
      console.error('Error crítico en guardado:', error);
      Alert.alert(
        'Error', 
        'Ocurrió un error inesperado. La tarjeta fue guardada en el historial local.',
        [{ text: 'Aceptar' }]
      );
    }
  };

// ✅ NUEVO ESTADO PARA SELECCIÓN MÚLTIPLE
const [modoSeleccion, setModoSeleccion] = useState(false);

// ✅ FUNCIÓN PARA TOGGLE SELECCIÓN DE TARJETA
const toggleSeleccionTarjeta = (id) => {
  setTarjetasSeleccionadas(prev => {
    if (prev.includes(id)) {
      return prev.filter(item => item !== id);
    } else {
      return [...prev, id];
    }
  });
};

// ✅ FUNCIÓN PARA SELECCIONAR TODAS/DESELECCIONAR TODAS
const toggleSeleccionarTodas = () => {
  if (tarjetasSeleccionadas.length === historial.length) {
    setTarjetasSeleccionadas([]);
  } else {
    setTarjetasSeleccionadas(historial.map(item => item.id));
  }
};

// ✅ FUNCIÓN PRINCIPAL MEJORADA CON SELECCIÓN MÚLTIPLE
const exportarAExcel = async () => {
  try {
    if (historial.length === 0) {
      Alert.alert('Info', 'No hay datos para exportar');
      return;
    }

    // Si ya hay tarjetas seleccionadas, preguntar qué hacer
    if (tarjetasSeleccionadas.length > 0) {
      Alert.alert(
        'Exportar Excel',
        `Tienes ${tarjetasSeleccionadas.length} tarjeta(s) seleccionada(s). ¿Qué deseas hacer?`,
        [
          { 
            text: 'Exportar Seleccionadas', 
            onPress: () => exportarTarjetasSeleccionadas() 
          },
          { 
            text: 'Seleccionar Otras', 
            onPress: () => setModoSeleccion(true) 
          },
          { 
            text: 'Exportar Todas', 
            onPress: () => exportarTodasLasTarjetas() 
          },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
    } else {
      // Si no hay selección, preguntar
      Alert.alert(
        'Exportar Excel',
        '¿Qué tarjetas deseas exportar?',
        [
          { 
            text: 'Seleccionar Tarjetas', 
            onPress: () => setModoSeleccion(true) 
          },
          { 
            text: 'Exportar Todas', 
            onPress: () => exportarTodasLasTarjetas() 
          },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
    }

  } catch (error) {
    console.error('Error en exportarAExcel:', error);
    Alert.alert('Error', 'Error al preparar exportación');
  }
};

// ✅ FUNCIÓN PARA EXPORTAR TARJETAS SELECCIONADAS
const exportarTarjetasSeleccionadas = async () => {
  try {
    const tarjetasFiltradas = historial.filter(item => 
      tarjetasSeleccionadas.includes(item.id)
    );

    if (tarjetasFiltradas.length === 0) {
      Alert.alert('Info', 'No hay tarjetas seleccionadas para exportar');
      return;
    }

    await generarExcel(tarjetasFiltradas, 'seleccionadas');
    setTarjetasSeleccionadas([]); // Limpiar selección después de exportar

  } catch (error) {
    console.error('Error exportando selección:', error);
    Alert.alert('Error', 'No se pudo exportar las tarjetas seleccionadas');
  }
};

// ✅ FUNCIÓN PARA EXPORTAR TODAS LAS TARJETAS
const exportarTodasLasTarjetas = async () => {
  try {
    await generarExcel(historial, 'todas');
  } catch (error) {
    console.error('Error exportando todas:', error);
    Alert.alert('Error', 'No se pudo exportar todas las tarjetas');
  }
};

// ✅ FUNCIÓN COMÚN PARA GENERAR EXCEL
const generarExcel = async (tarjetas, tipo) => {
  // Preparar datos - CADA CAMPO EN SU PROPIA COLUMNA
  const datosExcel = tarjetas.map((item, index) => {
    return {
      'ID': item.id,
      'Fecha': item.fecha,
      'Emitida Por': item.emitidaPor || '',
      'Cargo': item.cargo || '',
      'Empresa': item.empresa || '',
      'Área Sitio': item.areaSitio || '',
      'Actividad Auditada': item.actividadAuditada || '',
      'Área Tarea Observada': item.areaTareaObservada || '',
      'Acción Tomada': item.accionTomada || '',
      'Categoría': item.categoria || '',
      'Notificado A': item.notificadoA || '',
      'Número Fotos': item.fotos ? item.fotos.length : 0,
      
      // TIPO DESVÍOS
      'Desvío Acto Inseguro': item.tipoDesvios?.accionInseguro ? 'SÍ' : 'NO',
      'Desvío Condición Insegura': item.tipoDesvios?.condicionInsegura ? 'SÍ' : 'NO',
      'Desvío Comportamiento': item.tipoDesvios?.comportamiento ? 'SÍ' : 'NO',
      'Desvío Seguridad Vial': item.tipoDesvios?.seguridadVial ? 'SÍ' : 'NO',
      'Desvío Condición Ambiental': item.tipoDesvios?.condicionAmbiental ? 'SÍ' : 'NO',
      'Desvío Aspectos Positivos': item.tipoDesvios?.aspectosPositivos ? 'SÍ' : 'NO',
      
      // REGLAS SALVAVIDA
      'Regla Analizo Riesgos': item.reglasIncumplidas?.analisisRiesgo ? 'SÍ' : 'NO',
      'Regla Uso EPPs': item.reglasIncumplidas?.unoEps ? 'SÍ' : 'NO',
      'Regla Suspendo Tareas': item.reglasIncumplidas?.suspendoTareasInseguras ? 'SÍ' : 'NO',
      'Regla Trabajo Químicos': item.reglasIncumplidas?.trabajoSeguroQuimicos ? 'SÍ' : 'NO',
      'Regla Señal Vial': item.reglasIncumplidas?.aplicoSenalVial ? 'SÍ' : 'NO',
      'Regla Sin Distracciones': item.reglasIncumplidas?.trabajoSinDistracciones ? 'SÍ' : 'NO',
      'Regla Trabajo Alturas': item.reglasIncumplidas?.trabajoAlturas ? 'SÍ' : 'NO',
      'Regla Bloqueo Etiquetado': item.reglasIncumplidas?.bloqueoEtiqueto ? 'SÍ' : 'NO',
      'Regla Espacios Confinados': item.reglasIncumplidas?.trabajoEspaciosConfinados ? 'SÍ' : 'NO',
      'Regla Trabajos Caliente': item.reglasIncumplidas?.prevengoRiesgoCalientes ? 'SÍ' : 'NO',
      'Regla Riesgos Mecánicos': item.reglasIncumplidas?.prevengoMecanicos ? 'SÍ' : 'NO',
      'Regla Traslado Cargas': item.reglasIncumplidas?.prevengoRiesgoCargas ? 'SÍ' : 'NO'
    };
  });

  // CREAR ARCHIVO EXCEL
  const worksheet = XLSX.utils.json_to_sheet(datosExcel);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Observaciones TOR");

  // Generar archivo Excel
  const excelBuffer = XLSX.write(workbook, { 
    bookType: 'xlsx', 
    type: 'base64',
    cellStyles: true 
  });

  // Guardar archivo
  const fileName = `TOR_${tipo === 'seleccionadas' ? 'Seleccionadas' : 'Completas'}_${new Date().toISOString().split('T')[0]}.xlsx`;
  const fileUri = `${FileSystem.documentDirectory}${fileName}`;
  
  await FileSystem.writeAsStringAsync(fileUri, excelBuffer, {
    encoding: FileSystem.EncodingType.Base64
  });

  // Compartir archivo
  if (Sharing) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Guardar Archivo Excel',
      UTI: 'org.openxmlformats.spreadsheetml.sheet'
    });
  }

  Alert.alert(
    '✅ Éxito', 
    `Archivo Excel generado correctamente.\n\n• ${tarjetas.length} tarjeta(s) exportada(s)\n• Formato Excel verdadero\n• 28 columnas separadas`,
    [{ text: 'OK' }]
  );
};

// ✅ FUNCIÓN PARA SOLO DATOS (CAMPOS SEPARADOS)
const exportarSoloDatos = async () => {
  try {
    // Preparar datos con cada campo en columna separada
    const datosExcel = historial.map((item, index) => {
      const desviosSeleccionados = Object.keys(item.tipoDesvios || {})
        .filter(key => item.tipoDesvios[key])
        .map(key => {
          const nombres = {
            'accionInseguro': 'ACTO INSEGURO',
            'condicionInsegura': 'CONDICIÓN INSEGURA', 
            'comportamiento': 'COMPORTAMIENTO',
            'seguridadVial': 'SEGURIDAD VIAL',
            'condicionAmbiental': 'CONDICIÓN AMBIENTAL',
            'aspectosPositivos': 'ASPECTOS POSITIVOS'
          };
          return nombres[key] || key;
        });

      const reglasSeleccionadas = Object.keys(item.reglasIncumplidas || {})
        .filter(key => item.reglasIncumplidas[key])
        .map(key => {
          const nombres = {
            'analisisRiesgo': 'ANALIZO RIESGOS',
            'unoEps': 'USO EPPS',
            'suspendoTareasInseguras': 'SUSPENDO TAREAS INSEGURAS',
            'trabajoSeguroQuimicos': 'TRABAJO SEGURO CON SUSTANCIAS QUÍMICAS',
            'aplicoSenalVial': 'APLICO SEÑAL VIAL',
            'trabajoSinDistracciones': 'TRABAJO SIN DISTRACCIONES',
            'trabajoAlturas': 'TRABAJO SEGURO EN ALTURAS',
            'bloqueoEtiqueto': 'BLOQUEO Y ETIQUETADO',
            'trabajoEspaciosConfinados': 'TRABAJO SEGURO EN ESPACIOS CONFINADOS',
            'prevengoRiesgoCalientes': 'PREVENGO RIESGOS CON TRABAJOS EN CALIENTE',
            'prevengoMecanicos': 'PREVENGO RIESGOS MECÁNICOS',
            'prevengoRiesgoCargas': 'PREVENGO RIESGOS AL TRASLADAR CARGAS'
          };
          return nombres[key] || key;
        });

      return {
        'ID': item.id,
        'Fecha': item.fecha,
        'Emitida Por': item.emitidaPor || '',
        'Cargo': item.cargo || '',
        'Empresa': item.empresa || '',
        'Área/Sitio': item.areaSitio || '',
        'Actividad Auditada': item.actividadAuditada || '',
        'Área/Tarea Observada': item.areaTareaObservada || '',
        'Acción Tomada': item.accionTomada || '',
        'Categoría': item.categoria || '',
        'Notificado A': item.notificadoA || '',
        'Número de Fotos': item.fotos ? item.fotos.length : 0,
        // CAMPOS SEPARADOS PARA TIPO DESVÍOS
        'Desvío - Acto Inseguro': item.tipoDesvios?.accionInseguro ? 'SÍ' : 'NO',
        'Desvío - Condición Insegura': item.tipoDesvios?.condicionInsegura ? 'SÍ' : 'NO',
        'Desvío - Comportamiento': item.tipoDesvios?.comportamiento ? 'SÍ' : 'NO',
        'Desvío - Seguridad Vial': item.tipoDesvios?.seguridadVial ? 'SÍ' : 'NO',
        'Desvío - Condición Ambiental': item.tipoDesvios?.condicionAmbiental ? 'SÍ' : 'NO',
        'Desvío - Aspectos Positivos': item.tipoDesvios?.aspectosPositivos ? 'SÍ' : 'NO',
        // CAMPOS SEPARADOS PARA REGLAS SALVAVIDA
        'Regla - Analizo Riesgos': item.reglasIncumplidas?.analisisRiesgo ? 'SÍ' : 'NO',
        'Regla - Uso EPPs': item.reglasIncumplidas?.unoEps ? 'SÍ' : 'NO',
        'Regla - Suspendo Tareas Inseguras': item.reglasIncumplidas?.suspendoTareasInseguras ? 'SÍ' : 'NO',
        'Regla - Trabajo Seguro Químicos': item.reglasIncumplidas?.trabajoSeguroQuimicos ? 'SÍ' : 'NO',
        'Regla - Aplico Señal Vial': item.reglasIncumplidas?.aplicoSenalVial ? 'SÍ' : 'NO',
        'Regla - Trabajo Sin Distracciones': item.reglasIncumplidas?.trabajoSinDistracciones ? 'SÍ' : 'NO',
        'Regla - Trabajo en Alturas': item.reglasIncumplidas?.trabajoAlturas ? 'SÍ' : 'NO',
        'Regla - Bloqueo y Etiquetado': item.reglasIncumplidas?.bloqueoEtiqueto ? 'SÍ' : 'NO',
        'Regla - Espacios Confinados': item.reglasIncumplidas?.trabajoEspaciosConfinados ? 'SÍ' : 'NO',
        'Regla - Trabajos en Caliente': item.reglasIncumplidas?.prevengoRiesgoCalientes ? 'SÍ' : 'NO',
        'Regla - Riesgos Mecánicos': item.reglasIncumplidas?.prevengoMecanicos ? 'SÍ' : 'NO',
        'Regla - Traslado de Cargas': item.reglasIncumplidas?.prevengoRiesgoCargas ? 'SÍ' : 'NO',
        // CAMPOS COMBINADOS (para referencia)
        'Desvíos Seleccionados': desviosSeleccionados.join('; '),
        'Reglas Incumplidas': reglasSeleccionadas.join('; ')
      };
    });

    // Crear contenido Excel
    const headers = Object.keys(datosExcel[0]).join('\t');
    const filas = datosExcel.map(item => 
      Object.values(item)
        .map(val => {
          if (typeof val === 'string' && (val.includes('"') || val.includes('\t') || val.includes('\n'))) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        })
        .join('\t')
    );
    
    const BOM = '\uFEFF';
    const contenidoExcel = BOM + [headers, ...filas].join('\n');

    // Guardar archivo
    const fileName = `TOR_Datos_Completos_${new Date().toISOString().split('T')[0]}.xls`;
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    
    await FileSystem.writeAsStringAsync(fileUri, contenidoExcel, {
      encoding: FileSystem.EncodingType.UTF8
    });

    // Compartir archivo
    if (Sharing) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/vnd.ms-excel',
        dialogTitle: 'Guardar Archivo Excel',
        UTI: 'com.microsoft.excel.xls'
      });
    }

    Alert.alert(
      '✅ Éxito', 
      'Archivo Excel generado con todos los campos separados.\n\n• Cada campo en columna individual\n• Soporte para caracteres españoles\n• Formato ideal para análisis',
      [{ text: 'OK' }]
    );

  } catch (error) {
    console.error('Error exportando datos:', error);
    Alert.alert('Error', 'No se pudo exportar: ' + error.message);
  }
};

// ✅ FUNCIÓN CON INFORMACIÓN DE FOTOS
const exportarConInfoFotos = async () => {
  try {
    const datosExcel = historial.map((item, index) => {
      // Información detallada de fotos
      const infoFotos = item.fotos ? 
        `Total: ${item.fotos.length} fotos | Nombres: ${item.fotos.map((foto, idx) => `Foto${idx + 1}`).join(', ')}` 
        : 'Sin fotos';

      return {
        'ID': item.id,
        'Fecha': item.fecha,
        'Emitida Por': item.emitidaPor || '',
        'Cargo': item.cargo || '',
        'Empresa': item.empresa || '',
        'Área/Sitio': item.areaSitio || '',
        'Actividad Auditada': item.actividadAuditada || '',
        'Área/Tarea Observada': item.areaTareaObservada || '',
        'Acción Tomada': item.accionTomada || '',
        'Categoría': item.categoria || '',
        'Notificado A': item.notificadoA || '',
        'Número de Fotos': item.fotos ? item.fotos.length : 0,
        'Información Fotos': infoFotos,
        'Fotos en PDF': item.fotos && item.fotos.length > 0 ? 'INCLUIDAS EN PDF' : 'NO HAY FOTOS',
        // Campos separados de desvíos
        'Desvío - Acto Inseguro': item.tipoDesvios?.accionInseguro ? 'SÍ' : 'NO',
        'Desvío - Condición Insegura': item.tipoDesvios?.condicionInsegura ? 'SÍ' : 'NO',
        'Desvío - Comportamiento': item.tipoDesvios?.comportamiento ? 'SÍ' : 'NO',
        'Desvío - Seguridad Vial': item.tipoDesvios?.seguridadVial ? 'SÍ' : 'NO',
        'Desvío - Condición Ambiental': item.tipoDesvios?.condicionAmbiental ? 'SÍ' : 'NO',
        'Desvío - Aspectos Positivos': item.tipoDesvios?.aspectosPositivos ? 'SÍ' : 'NO',
      };
    });

    // Crear contenido Excel
    const headers = Object.keys(datosExcel[0]).join('\t');
    const filas = datosExcel.map(item => 
      Object.values(item)
        .map(val => {
          if (typeof val === 'string' && (val.includes('"') || val.includes('\t') || val.includes('\n'))) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        })
        .join('\t')
    );
    
    const BOM = '\uFEFF';
    const contenidoExcel = BOM + [headers, ...filas].join('\n');

    // Guardar archivo
    const fileName = `TOR_Datos_Con_Fotos_${new Date().toISOString().split('T')[0]}.xls`;
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    
    await FileSystem.writeAsStringAsync(fileUri, contenidoExcel, {
      encoding: FileSystem.EncodingType.UTF8
    });

    // Compartir archivo
    if (Sharing) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/vnd.ms-excel',
        dialogTitle: 'Guardar Archivo Excel',
        UTI: 'com.microsoft.excel.xls'
      });
    }

    Alert.alert(
      '✅ Éxito', 
      'Archivo Excel con información de fotos generado.\n\n• Campos separados en columnas\n• Información detallada de fotos\n• Las fotos están incluidas en los PDFs generados',
      [{ text: 'OK' }]
    );

  } catch (error) {
    console.error('Error exportando con info fotos:', error);
    Alert.alert('Error', 'No se pudo exportar: ' + error.message);
  }
};

  const limpiarFormulario = () => {
    setFormData({
      emitidaPor: '',
      cargo: '',
      fecha: formatFecha(),
      areaSitio: '',
      empresa: '',
      actividadAuditada: '',
      tipoDesvios: {
        accionInseguro: false,
        condicionInsegura: false,
        comportamiento: false,
        seguridadVial: false,
        condicionAmbiental: false,
        aspectosPositivos: false
      },
      areaTareaObservada: '',
      accionTomada: '',
      categoria: '',
      notificadoA: ''
    });
    setReglasIncumplidas({
      analisisRiesgo: false,
      unoEps: false,
      suspendoTareasInseguras: false,
      trabajoSeguroQuimicos: false,
      aplicoSenalVial: false,
      trabajoSinDistracciones: false,
      trabajoAlturas: false,
      bloqueoEtiqueto: false,
      trabajoEspaciosConfinados: false,
      prevengoRiesgoCalientes: false,
      prevengoMecanicos: false,
      prevengoRiesgoCargas: false
    });
    setFotos([]);
    setCurrentSide(1);
  };

  // FUNCIONES PARA MANEJO DE FOTOS
  const seleccionarFoto = async () => {
    if (!ImagePicker) {
      Alert.alert('Funcionalidad no disponible', 'La selección de fotos no está disponible');
      return;
    }

    if (fotos.length >= 3) {
      Alert.alert('Límite alcanzado', 'Solo puedes seleccionar hasta 3 fotos');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaType: 'photo',
        quality: 0.8,
        allowsMultipleSelection: true,
        selectionLimit: 3 - fotos.length,
      });
      
      if (!result.canceled && result.assets) {
        const nuevasFotos = result.assets.map(asset => ({
          uri: asset.uri,
          nombre: `observacion_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`
        }));
        setFotos([...fotos, ...nuevasFotos]);
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo seleccionar la foto');
    }
  };

  const eliminarFoto = (index) => {
    const nuevasFotos = [...fotos];
    nuevasFotos.splice(index, 1);
    setFotos(nuevasFotos);
  };

  const toggleTipoDesvio = (key) => {
    setFormData(prev => ({
      ...prev,
      tipoDesvios: {
        ...prev.tipoDesvios,
        [key]: !prev.tipoDesvios[key]
      }
    }));
  };

  const toggleReglaIncumplida = (key) => {
    setReglasIncumplidas(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

// COMPONENTE DE HISTORIAL MEJORADO CON SELECCIÓN
const renderHistorial = () => (
  <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
    <View style={styles.header}>
      <Text style={styles.headerTitle}>HISTORIAL DE OBSERVACIONES</Text>
      {modoSeleccion && (
        <Text style={styles.seleccionInfo}>
          {tarjetasSeleccionadas.length} tarjeta(s) seleccionada(s)
        </Text>
      )}
    </View>

    <TouchableOpacity 
      style={styles.backButton}
      onPress={() => {
        setMostrarHistorial(false);
        setModoSeleccion(false);
        setTarjetasSeleccionadas([]);
      }}
    >
      <Text style={styles.backButtonText}>← VOLVER AL FORMULARIO</Text>
    </TouchableOpacity>

    {/* 🆕 BOTONES MEJORADOS PARA EXPORTACIÓN */}
    <View style={styles.exportButtonsContainer}>
      {modoSeleccion ? (
        // BOTONES EN MODO SELECCIÓN
        <View style={styles.seleccionButtonsContainer}>
          <TouchableOpacity 
            style={styles.confirmarButton}
            onPress={() => {
              if (tarjetasSeleccionadas.length === 0) {
                Alert.alert('Info', 'Selecciona al menos una tarjeta para exportar');
                return;
              }
              exportarTarjetasSeleccionadas();
              setModoSeleccion(false);
            }}
          >
            <Text style={styles.confirmarButtonText}>
              ✅ EXPORTAR {tarjetasSeleccionadas.length} SELECCIONADAS
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.toggleAllButton}
            onPress={toggleSeleccionarTodas}
          >
            <Text style={styles.toggleAllButtonText}>
              {tarjetasSeleccionadas.length === historial.length ? '❌ DESELECCIONAR TODAS' : '☑️ SELECCIONAR TODAS'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.cancelarButton}
            onPress={() => {
              setModoSeleccion(false);
              setTarjetasSeleccionadas([]);
            }}
          >
            <Text style={styles.cancelarButtonText}>✖️ CANCELAR</Text>
          </TouchableOpacity>
        </View>
      ) : (
        // BOTONES NORMALES
        <>
          <TouchableOpacity 
            style={styles.exportButton}
            onPress={exportarAExcel}
          >
            <Text style={styles.exportButtonText}>📊 EXPORTAR A EXCEL</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.seleccionarButton}
            onPress={() => setModoSeleccion(true)}
          >
            <Text style={styles.seleccionarButtonText}>🔘 SELECCIONAR TARJETAS</Text>
          </TouchableOpacity>
        </>
      )}
    </View>

    {historial.length === 0 ? (
      <View style={styles.emptyHistory}>
        <Text style={styles.emptyHistoryText}>No hay observaciones guardadas</Text>
      </View>
    ) : (
      historial.map((item) => (
        <TouchableOpacity 
          key={item.id} 
          style={[
            styles.historyItem,
            modoSeleccion && styles.historyItemSeleccionable,
            tarjetasSeleccionadas.includes(item.id) && styles.historyItemSeleccionada
          ]}
          onPress={() => {
            if (modoSeleccion) {
              toggleSeleccionTarjeta(item.id);
            }
          }}
        >
          {modoSeleccion && (
            <View style={[
              styles.checkboxSeleccion,
              tarjetasSeleccionadas.includes(item.id) && styles.checkboxSeleccionada
            ]}>
              {tarjetasSeleccionadas.includes(item.id) && <Text style={styles.checkmark}>✓</Text>}
            </View>
          )}

          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>{item.emitidaPor || 'Sin nombre'}</Text>
            {!modoSeleccion && (
              <TouchableOpacity 
                style={styles.deleteButton}
                onPress={() => eliminarTarjeta(item.id)}
              >
                <Text style={styles.deleteButtonText}>🗑️</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.historyText}>Cargo: {item.cargo || 'No especificado'}</Text>
          <Text style={styles.historyText}>Fecha: {item.fecha}</Text>
          <Text style={styles.historyText}>Actividad: {item.actividadAuditada || 'No especificada'}</Text>
          <Text style={styles.historyText}>Categoría: {item.categoria || 'No especificada'}</Text>
          <Text style={styles.historyText}>Fotos: {item.fotos ? item.fotos.length : 0}</Text>
          
          {modoSeleccion && tarjetasSeleccionadas.includes(item.id) && (
            <View style={styles.seleccionadoBadge}>
              <Text style={styles.seleccionadoText}>SELECCIONADO</Text>
            </View>
          )}
          
          <View style={styles.historyFooter}>
            <Text style={styles.historyDate}>{item.fecha}</Text>
          </View>
        </TouchableOpacity>
      ))
    )}
  </ScrollView>
);

  // COMPONENTE PARA MOSTRAR FOTOS
  const GaleriaFotos = () => (
    <View style={styles.galeriaContainer}>
      <Text style={styles.galeriaTitulo}>FOTOS DE LA OBSERVACIÓN ({fotos.length}/3)</Text>
      
      <View style={styles.botonesFotoContainer}>
        <TouchableOpacity style={styles.botonFoto} onPress={seleccionarFoto}>
          <Text style={styles.botonFotoTexto}>🖼️ ELEGIR FOTOS</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fotosGrid}>
        {fotos.map((foto, index) => (
          <View key={index} style={styles.fotoItem}>
            <Image source={{ uri: foto.uri }} style={styles.foto} />
            <TouchableOpacity 
              style={styles.botonEliminar}
              onPress={() => eliminarFoto(index)}
            >
              <Text style={styles.botonEliminarTexto}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        
        {Array.from({ length: 3 - fotos.length }).map((_, index) => (
          <View key={`empty-${index}`} style={styles.fotoVacia}>
            <Text style={styles.fotoVaciaTexto}>Foto {fotos.length + index + 1}</Text>
          </View>
        ))}
      </View>
    </View>
  );

// HEADER MEJORADO CON IMAGEN - TAMAÑO AJUSTADO
const HeaderConHistorial = ({ esLado2 = false }) => (
  <View style={styles.header}>
    {/* IMAGEN CON TAMAÑO REDUCIDO */}
    <Image 
  source={require('./assets/logotor.png')}
  style={{ width: 350, height: 109, resizeMode: 'contain', marginBottom: 5 }}
/>
    
    {/* SUBTÍTULO MÁS PEQUEÑO */}
    {esLado2 && (
      <Text style={styles.headerSubtitle}>LADO 2</Text>
    )}
    
    {/* BOTÓN HISTORIAL CON MARGEN REDUCIDO */}
    <TouchableOpacity 
      style={styles.historyButton}
      onPress={() => setMostrarHistorial(true)}
    >
      <Text style={styles.historyButtonText}>📋 HISTORIAL ({historial.length})</Text>
    </TouchableOpacity>
  </View>
);

  // LADO 1
  const renderSide1 = () => (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <HeaderConHistorial esLado2={false} />

      <View style={styles.twoColumnSection}>
        <View style={styles.column}>
          <View style={styles.fieldRow}>
            <Text style={styles.label}>EMITIDA POR:</Text>
            <TextInput
              style={styles.input}
              value={formData.emitidaPor}
              onChangeText={(text) => setFormData(prev => ({...prev, emitidaPor: text}))}
              placeholder="Nombre"
            />
          </View>

          <View style={styles.fieldRow}>
            <Text style={styles.label}>FECHA:</Text>
            <TextInput
              style={styles.input}
              value={formData.fecha}
              onChangeText={(text) => setFormData(prev => ({...prev, fecha: text}))}
              placeholder="DD-MM-AA HH:MM"
            />
          </View>

          <View style={styles.fieldRow}>
            <Text style={styles.label}>EMPRESA:</Text>
            <TextInput
              style={styles.input}
              value={formData.empresa}
              onChangeText={(text) => setFormData(prev => ({...prev, empresa: text}))}
              placeholder="Empresa"
            />
          </View>
        </View>

        <View style={styles.column}>
          <View style={styles.fieldRow}>
            <Text style={styles.label}>CARGO:</Text>
            <TextInput
              style={styles.input}
              value={formData.cargo}
              onChangeText={(text) => setFormData(prev => ({...prev, cargo: text}))}
              placeholder="Cargo"
            />
          </View>

          <View style={styles.fieldRow}>
            <Text style={styles.label}>AREA SITIO:</Text>
            <TextInput
              style={styles.input}
              value={formData.areaSitio}
              onChangeText={(text) => setFormData(prev => ({...prev, areaSitio: text}))}
              placeholder="Área/Sitio"
            />
          </View>
          
          <View style={styles.fieldSpacer}></View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>ACTIVIDAD AUDITADA:</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={formData.actividadAuditada}
          onChangeText={(text) => setFormData(prev => ({...prev, actividadAuditada: text}))}
          placeholder="Describa la actividad observada"
          multiline
          numberOfLines={3}
        />
      </View>

      <GaleriaFotos />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>TIPO DE DESVÍOS</Text>
        <View style={styles.tableContainer}>
          <View style={styles.tableRow}>
            <TouchableOpacity 
              style={[styles.tableCell, styles.checkboxCell]}
              onPress={() => toggleTipoDesvio('accionInseguro')}
            >
              <View style={[
                styles.checkbox,
                formData.tipoDesvios.accionInseguro && styles.checkboxSelected
              ]}>
                {formData.tipoDesvios.accionInseguro && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.tableText}>ACTO INSEGURO</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tableCell, styles.checkboxCell]}
              onPress={() => toggleTipoDesvio('condicionInsegura')}
            >
              <View style={[
                styles.checkbox,
                formData.tipoDesvios.condicionInsegura && styles.checkboxSelected
              ]}>
                {formData.tipoDesvios.condicionInsegura && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.tableText}>CONDICIÓN INSEGURA</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tableRow}>
            <TouchableOpacity 
              style={[styles.tableCell, styles.checkboxCell]}
              onPress={() => toggleTipoDesvio('comportamiento')}
            >
              <View style={[
                styles.checkbox,
                formData.tipoDesvios.comportamiento && styles.checkboxSelected
              ]}>
                {formData.tipoDesvios.comportamiento && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.tableText}>COMPORTAMIENTO</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tableCell, styles.checkboxCell]}
              onPress={() => toggleTipoDesvio('seguridadVial')}
            >
              <View style={[
                styles.checkbox,
                formData.tipoDesvios.seguridadVial && styles.checkboxSelected
              ]}>
                {formData.tipoDesvios.seguridadVial && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.tableText}>SEGURIDAD VIAL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tableRow}>
            <TouchableOpacity 
              style={[styles.tableCell, styles.checkboxCell]}
              onPress={() => toggleTipoDesvio('condicionAmbiental')}
            >
              <View style={[
                styles.checkbox,
                formData.tipoDesvios.condicionAmbiental && styles.checkboxSelected
              ]}>
                {formData.tipoDesvios.condicionAmbiental && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.tableText}>CONDICIÓN AMBIENTAL</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tableCell, styles.checkboxCell]}
              onPress={() => toggleTipoDesvio('aspectosPositivos')}
            >
              <View style={[
                styles.checkbox,
                formData.tipoDesvios.aspectosPositivos && styles.checkboxSelected
              ]}>
                {formData.tipoDesvios.aspectosPositivos && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.tableText}>ASPECTOS POSITIVOS</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>AREA / TAREA OBSERVADA:</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={formData.areaTareaObservada}
          onChangeText={(text) => setFormData(prev => ({...prev, areaTareaObservada: text}))}
          placeholder="Describa el área o tarea específica"
          multiline
          numberOfLines={3}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>ACCIÓN TOMADA:</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={formData.accionTomada}
          onChangeText={(text) => setFormData(prev => ({...prev, accionTomada: text}))}
          placeholder="Describa las acciones tomadas"
          multiline
          numberOfLines={3}
        />
      </View>

      <TouchableOpacity 
        style={styles.nextButton}
        onPress={() => setCurrentSide(2)}
      >
        <Text style={styles.nextButtonText}>CONTINUAR AL LADO 2 →</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  // LADO 2
  const renderSide2 = () => (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <HeaderConHistorial esLado2={true} />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>CATEGORÍA:</Text>
        <View style={styles.categoriasGrid}>
          <View style={styles.categoriasColumn}>
            {categorias.slice(0, 6).map((categoria, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.categoriaItem,
                  formData.categoria === categoria && styles.categoriaSelected
                ]}
                onPress={() => setFormData(prev => ({...prev, categoria}))}
              >
                <Text style={styles.categoriaText}>• {categoria}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.categoriasColumn}>
            {categorias.slice(6).map((categoria, index) => (
              <TouchableOpacity
                key={index + 6}
                style={[
                  styles.categoriaItem,
                  formData.categoria === categoria && styles.categoriaSelected
                ]}
                onPress={() => setFormData(prev => ({...prev, categoria}))}
              >
                <Text style={styles.categoriaText}>• {categoria}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>QUE REGLA SALVAVIDA SE INCUMPLIO:</Text>
        
        <View style={styles.reglasContainer}>
          <View style={styles.reglasColumn}>
            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('analisisRiesgo')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.analisisRiesgo && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.analisisRiesgo && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Analizo Riesgos</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('suspendoTareasInseguras')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.suspendoTareasInseguras && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.suspendoTareasInseguras && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Suspendo tareas inseguras</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('aplicoSenalVial')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.aplicoSenalVial && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.aplicoSenalVial && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Aplicó señal vial</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('trabajoAlturas')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.trabajoAlturas && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.trabajoAlturas && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Trabajo seguro en alturas</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('trabajoEspaciosConfinados')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.trabajoEspaciosConfinados && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.trabajoEspaciosConfinados && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Trabajo seguro en espacios confinados</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('prevengoMecanicos')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.prevengoMecanicos && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.prevengoMecanicos && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Prevengo Riesgos Mecánicos</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.reglasColumn}>
            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('unoEps')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.unoEps && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.unoEps && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Uso EPPs</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('trabajoSeguroQuimicos')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.trabajoSeguroQuimicos && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.trabajoSeguroQuimicos && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Trabajo seguro con sustancias químicas</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('trabajoSinDistracciones')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.trabajoSinDistracciones && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.trabajoSinDistracciones && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Trabajo seguro sin distracciones</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('bloqueoEtiqueto')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.bloqueoEtiqueto && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.bloqueoEtiqueto && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Bloqueo y Etiquetado</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('prevengoRiesgoCalientes')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.prevengoRiesgoCalientes && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.prevengoRiesgoCalientes && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Prevengo riesgos con trabajos en Caliente</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.reglaItem}
              onPress={() => toggleReglaIncumplida('prevengoRiesgoCargas')}
            >
              <View style={[
                styles.reglaCheckbox,
                reglasIncumplidas.prevengoRiesgoCargas && styles.reglaCheckboxSelected
              ]}>
                {reglasIncumplidas.prevengoRiesgoCargas && <Text style={styles.reglaCheckmark}>✓</Text>}
              </View>
              <Text style={styles.reglaText}>Prevengo Riesgos cuando traslado cargas</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>SE NOTIFICA A:</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={formData.notificadoA}
          onChangeText={(text) => setFormData(prev => ({...prev, notificadoA: text}))}
          placeholder="Persona o departamento a notificar"
          multiline
          numberOfLines={2}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Libre de Incidentes y Daños en un Entorno de Responsabilidad</Text>
        <Text style={styles.footerWarning}>EL TRABAJO PUEDE PARAR, TU VIDA NO</Text>
        <Text style={styles.footerCompany}>Confipetrol</Text>
        <Text style={styles.footerDate}>{formatFecha()}</Text>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => setCurrentSide(1)}
        >
          <Text style={styles.backButtonText}>← VOLVER AL LADO 1</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.submitButton, generandoPDF && styles.submitButtonDisabled]}
          onPress={guardarTarjetaCompleta}
          disabled={generandoPDF}
        >
          <Text style={styles.submitButtonText}>
            {generandoPDF ? '🔄 GENERANDO PDF...' : '💾 GUARDAR Y GENERAR PDF'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  // RENDER PRINCIPAL
  if (mostrarHistorial) {
    return renderHistorial();
  }

  return (
    <SafeAreaView style={styles.mainContainer}>
      <StatusBar backgroundColor="#1a237e" barStyle="light-content" />
      {currentSide === 1 ? renderSide1() : renderSide2()}
    </SafeAreaView>
  );
}

// ESTILOS (se mantienen iguales)
const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 30,
  },
  header: {
    backgroundColor: '#1a237e',
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
    borderRadius: 8,
  },
  headerTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  historyButton: {
    backgroundColor: '#ff9800',
    padding: 10,
    borderRadius: 6,
    marginTop: 10,
  },
  historyButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  twoColumnSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
    alignItems: 'flex-start',
  },
  column: {
    flex: 1,
    marginHorizontal: 5,
  },
  fieldRow: {
    marginBottom: 12,
    minHeight: 65,
  },
  fieldSpacer: {
    height: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#1a237e',
    textAlign: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
    color: '#333',
    height: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 4,
    padding: 10,
    fontSize: 14,
    backgroundColor: '#f9f9f9',
    minHeight: 40,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  tableContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 4,
    marginTop: 10,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  tableCell: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
  },
  checkboxCell: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tableText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 8,
    textAlign: 'center',
    flex: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: '#1a237e',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#1a237e',
  },
  checkmark: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  nextButton: {
    backgroundColor: '#1a237e',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  nextButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  galeriaContainer: {
    marginBottom: 20,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  galeriaTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#1a237e',
    textAlign: 'center',
  },
  botonesFotoContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 15,
  },
  botonFoto: {
    backgroundColor: '#28a745',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 5,
    minWidth: 150,
  },
  botonFotoTexto: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  fotosGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  fotoItem: {
    width: '32%',
    aspectRatio: 1,
    marginBottom: 8,
    position: 'relative',
  },
  foto: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#dee2e6',
  },
  botonEliminar: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#dc3545',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  botonEliminarTexto: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  fotoVacia: {
    width: '32%',
    aspectRatio: 1,
    backgroundColor: '#e9ecef',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ced4da',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fotoVaciaTexto: {
    color: '#6c757d',
    fontSize: 12,
    textAlign: 'center',
  },
  categoriasGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  categoriasColumn: {
    flex: 1,
    marginHorizontal: 5,
  },
  categoriaItem: {
    paddingVertical: 6,
    paddingHorizontal: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  categoriaSelected: {
    backgroundColor: '#e3f2fd',
    borderRadius: 4,
  },
  categoriaText: {
    fontSize: 11,
    color: '#333',
    lineHeight: 14,
  },
  reglasContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reglasColumn: {
    flex: 1,
    marginHorizontal: 5,
  },
  reglaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    padding: 4,
  },
  reglaCheckbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: '#d32f2f',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  reglaCheckboxSelected: {
    backgroundColor: '#d32f2f',
  },
  reglaCheckmark: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  reglaText: {
    fontSize: 11,
    color: '#333',
    flex: 1,
    lineHeight: 13,
  },
  footer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  footerWarning: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#d32f2f',
    textAlign: 'center',
    marginBottom: 5,
  },
  footerCompany: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a237e',
    textAlign: 'center',
    marginBottom: 5,
  },
  footerDate: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  backButton: {
    backgroundColor: '#666',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  backButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  submitButton: {
    backgroundColor: '#007bff',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
    marginLeft: 10,
  },
  submitButtonDisabled: {
    backgroundColor: '#6c757d',
    opacity: 0.7,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyHistory: {
    padding: 40,
    alignItems: 'center',
  },
  emptyHistoryText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  historyItem: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    margin: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a237e',
  },
  deleteButton: {
    padding: 5,
  },
  deleteButtonText: {
    fontSize: 16,
  },
  historyText: {
    fontSize: 12,
    color: '#333',
    marginBottom: 4,
  },
  historyFooter: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#dee2e6',
  },
  historyDate: {
    fontSize: 10,
    color: '#666',
    textAlign: 'right',
  },
});