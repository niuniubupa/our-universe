type ReadToken={resource:string;version:number;epoch:number;owner?:string}
export class LatestReadGate{
 private owner?:string
 private epoch=0
 private versions=new Map<string,number>()
 setOwner(owner?:string){if(owner!==this.owner){this.owner=owner;this.invalidate()}}
 invalidate(){this.epoch++;this.versions.clear()}
 begin(resource:string):ReadToken{const version=(this.versions.get(resource)||0)+1;this.versions.set(resource,version);return {resource,version,epoch:this.epoch,owner:this.owner}}
 current(token:ReadToken){return token.epoch===this.epoch&&token.owner===this.owner&&this.versions.get(token.resource)===token.version}
}
