using UnityEditor;using UnityEngine;
public class ImportFix:AssetPostprocessor{
 void OnPreprocessModel(){var i=(ModelImporter)assetImporter;i.globalScale=1;i.importNormals=ModelImporterNormals.Import;
 i.materialImportMode=ModelImporterMaterialImportMode.ImportViaMaterialDescription;}
 void OnPreprocessTexture(){var i=(TextureImporter)assetImporter;i.mipmapEnabled=true;i.maxTextureSize=1024;
 i.textureCompression=TextureImporterCompression.Compressed;}}
