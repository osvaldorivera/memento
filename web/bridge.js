// Shared by the board, browser store, and memory-only demo.
function bloodBridge(engine){
  const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
  const max=1048576;
  return function call(operation,value,args=()=>[],limit,type){
    const buffers=[];
    function allocate(size){
      const pointer=engine.blood_alloc(size,16)>>>0;
      if(!pointer)throw Error('Allocation failed');
      buffers.push([pointer,size]);
      return pointer;
    }
    function encode(input){
      const data=encoder.encode(JSON.stringify(input));
      if(!data.length||data.length>max)throw Error('Rejected Blood input size');
      const pointer=allocate(data.length);
      new Uint8Array(engine.memory.buffer,pointer,data.length).set(data);
      return [pointer,data.length];
    }
    try{
      const source=value===undefined?[]:encode(value);
      const params=args(encode);
      const capacity=limit||Math.min(max,(source[1]??0)*2+2048);
      const pointer=allocate(capacity);
      const length=operation(...source,...params,pointer,capacity)>>>0;
      if(!length||length>capacity)throw Error('Rejected Blood request');
      const output=new Uint8Array(engine.memory.buffer,pointer,length);
      if(type==="text")return decoder.decode(output);
      return type?new Blob([output],{type}):JSON.parse(decoder.decode(output));
    }finally{
      for(const [pointer,size] of buffers)engine.blood_free(pointer,size);
    }
  };
}
