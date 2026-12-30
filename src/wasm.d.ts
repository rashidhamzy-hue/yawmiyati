/** A compiled WebAssembly module: the build hands the Workers runtime the module itself, never its bytes. */
declare module "*.wasm?module"{const module:WebAssembly.Module;export default module;}
