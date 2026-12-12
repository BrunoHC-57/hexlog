export function captureProjectContext(state,fields=null){
 return Object.freeze({faction:state.faction,war:String(state.war),fields:fields?structuredClone(fields):null});
}
export function checkProjectContext(state,context){
 if(!context||context.faction!==state.faction||context.war!==String(state.war)){
  throw Error('Cambió la guerra o la facción en otra pestaña. Cancela y abre de nuevo este formulario.');
 }
}
