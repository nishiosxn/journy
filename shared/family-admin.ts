export function cleanName(value:string,required=true){
 const name=value.trim().normalize('NFC');
 if((required&&!name)||name.length>40||/[\u0000-\u001f\u007f]/u.test(name))throw Error('INVALID_NAME');
 return name;
}
export function familyDisplayName(firstName:string|undefined,fallback:string){return firstName||fallback;}
