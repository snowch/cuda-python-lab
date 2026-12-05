; ModuleID = "online$1"
target triple = "nvptx64-nvidia-cuda"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-i128:128:128-f32:32:32-f64:64:64-v16:16:16-v32:32:32-v64:64:64-v128:128:128-n16:32:64"

@"_ZN08NumbaEnv10lab_kernel6onlineB2v1B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx" = common global i8* null
define void @"_ZN10lab_kernel6onlineB2v1B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx"(i8* %"arg.q.0", i8* %"arg.q.1", i64 %"arg.q.2", i64 %"arg.q.3", float* %"arg.q.4", i64 %"arg.q.5.0", i64 %"arg.q.5.1", i64 %"arg.q.6.0", i64 %"arg.q.6.1", i8* %"arg.k.0", i8* %"arg.k.1", i64 %"arg.k.2", i64 %"arg.k.3", float* %"arg.k.4", i64 %"arg.k.5.0", i64 %"arg.k.5.1", i64 %"arg.k.6.0", i64 %"arg.k.6.1", i8* %"arg.v.0", i8* %"arg.v.1", i64 %"arg.v.2", i64 %"arg.v.3", float* %"arg.v.4", i64 %"arg.v.5.0", i64 %"arg.v.5.1", i64 %"arg.v.6.0", i64 %"arg.v.6.1", i8* %"arg.pos.0", i8* %"arg.pos.1", i64 %"arg.pos.2", i64 %"arg.pos.3", i32* %"arg.pos.4", i64 %"arg.pos.5.0", i64 %"arg.pos.6.0", i8* %"arg.out.0", i8* %"arg.out.1", i64 %"arg.out.2", i64 %"arg.out.3", float* %"arg.out.4", i64 %"arg.out.5.0", i64 %"arg.out.5.1", i64 %"arg.out.6.0", i64 %"arg.out.6.1", i64 %"arg.m", i64 %"arg.n", i64 %"arg.d", i64 %"arg.w", i64 %"arg.scale")
{
entry:
  %"inserted.meminfo" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.q.0", 0
  %"inserted.parent" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo", i8* %"arg.q.1", 1
  %"inserted.nitems" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent", i64 %"arg.q.2", 2
  %"inserted.itemsize" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems", i64 %"arg.q.3", 3
  %"inserted.data" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize", float* %"arg.q.4", 4
  %".51" = insertvalue [2 x i64] undef, i64 %"arg.q.5.0", 0
  %".52" = insertvalue [2 x i64] %".51", i64 %"arg.q.5.1", 1
  %"inserted.shape" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data", [2 x i64] %".52", 5
  %".53" = insertvalue [2 x i64] undef, i64 %"arg.q.6.0", 0
  %".54" = insertvalue [2 x i64] %".53", i64 %"arg.q.6.1", 1
  %"inserted.strides" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape", [2 x i64] %".54", 6
  %"inserted.meminfo.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.k.0", 0
  %"inserted.parent.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo.1", i8* %"arg.k.1", 1
  %"inserted.nitems.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent.1", i64 %"arg.k.2", 2
  %"inserted.itemsize.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems.1", i64 %"arg.k.3", 3
  %"inserted.data.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize.1", float* %"arg.k.4", 4
  %".55" = insertvalue [2 x i64] undef, i64 %"arg.k.5.0", 0
  %".56" = insertvalue [2 x i64] %".55", i64 %"arg.k.5.1", 1
  %"inserted.shape.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data.1", [2 x i64] %".56", 5
  %".57" = insertvalue [2 x i64] undef, i64 %"arg.k.6.0", 0
  %".58" = insertvalue [2 x i64] %".57", i64 %"arg.k.6.1", 1
  %"inserted.strides.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape.1", [2 x i64] %".58", 6
  %"inserted.meminfo.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.v.0", 0
  %"inserted.parent.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo.2", i8* %"arg.v.1", 1
  %"inserted.nitems.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent.2", i64 %"arg.v.2", 2
  %"inserted.itemsize.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems.2", i64 %"arg.v.3", 3
  %"inserted.data.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize.2", float* %"arg.v.4", 4
  %".59" = insertvalue [2 x i64] undef, i64 %"arg.v.5.0", 0
  %".60" = insertvalue [2 x i64] %".59", i64 %"arg.v.5.1", 1
  %"inserted.shape.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data.2", [2 x i64] %".60", 5
  %".61" = insertvalue [2 x i64] undef, i64 %"arg.v.6.0", 0
  %".62" = insertvalue [2 x i64] %".61", i64 %"arg.v.6.1", 1
  %"inserted.strides.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape.2", [2 x i64] %".62", 6
  %"inserted.meminfo.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} undef, i8* %"arg.pos.0", 0
  %"inserted.parent.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.meminfo.3", i8* %"arg.pos.1", 1
  %"inserted.nitems.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.parent.3", i64 %"arg.pos.2", 2
  %"inserted.itemsize.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.nitems.3", i64 %"arg.pos.3", 3
  %"inserted.data.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.itemsize.3", i32* %"arg.pos.4", 4
  %".63" = insertvalue [1 x i64] undef, i64 %"arg.pos.5.0", 0
  %"inserted.shape.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.data.3", [1 x i64] %".63", 5
  %".64" = insertvalue [1 x i64] undef, i64 %"arg.pos.6.0", 0
  %"inserted.strides.3" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.shape.3", [1 x i64] %".64", 6
  %"inserted.meminfo.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.out.0", 0
  %"inserted.parent.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo.4", i8* %"arg.out.1", 1
  %"inserted.nitems.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent.4", i64 %"arg.out.2", 2
  %"inserted.itemsize.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems.4", i64 %"arg.out.3", 3
  %"inserted.data.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize.4", float* %"arg.out.4", 4
  %".65" = insertvalue [2 x i64] undef, i64 %"arg.out.5.0", 0
  %".66" = insertvalue [2 x i64] %".65", i64 %"arg.out.5.1", 1
  %"inserted.shape.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data.4", [2 x i64] %".66", 5
  %".67" = insertvalue [2 x i64] undef, i64 %"arg.out.6.0", 0
  %".68" = insertvalue [2 x i64] %".67", i64 %"arg.out.6.1", 1
  %"inserted.strides.4" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape.4", [2 x i64] %".68", 6
  %"q" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  %"k" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  %"v" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  %"pos" = alloca {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %"out" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %"n" = alloca i64
  store i64 0, i64* %"n"
  %"d" = alloca i64
  store i64 0, i64* %"d"
  %"w" = alloca i64
  store i64 0, i64* %"w"
  %"scale" = alloca i64
  store i64 0, i64* %"scale"
  %"t" = alloca i64
  store i64 0, i64* %"t"
  %"quot" = alloca i64
  store i64 0, i64* %"quot"
  %"rem" = alloca i64
  store i64 0, i64* %"rem"
  %".115" = alloca i64
  store i64 0, i64* %".115"
  %".118" = alloca i64
  store i64 0, i64* %".118"
  %"row" = alloca i64
  store i64 0, i64* %"row"
  %"quot.1" = alloca i64
  store i64 0, i64* %"quot.1"
  %"rem.1" = alloca i64
  store i64 0, i64* %"rem.1"
  %".161" = alloca i64
  store i64 0, i64* %".161"
  %".164" = alloca i64
  store i64 0, i64* %".164"
  %"col" = alloca i64
  store i64 0, i64* %"col"
  %"maximum.2" = alloca double
  store double 0.0, double* %"maximum.2"
  %"denom.2" = alloca double
  store double 0.0, double* %"denom.2"
  %"numer.2" = alloca double
  store double 0.0, double* %"numer.2"
  %".209" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".209"
  %".221" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".221"
  %".225" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".225"
  %".234" = alloca i64
  store i64 0, i64* %".234"
  %".237" = alloca i64
  store i64 0, i64* %".237"
  %"$phi134.0" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi134.0"
  %".276" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".276"
  %".279" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".279"
  %".305" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".305"
  %".311" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".311"
  %"$phi138.1" = alloca i64
  store i64 0, i64* %"$phi138.1"
  %"j" = alloca i64
  store i64 0, i64* %"j"
  %".329" = alloca {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329"
  %"maximum.3" = alloca double
  store double 0.0, double* %"maximum.3"
  %"denom.3" = alloca double
  store double 0.0, double* %"denom.3"
  %"numer.3" = alloca double
  store double 0.0, double* %"numer.3"
  %"score.3" = alloca double
  store double 0.0, double* %"score.3"
  %".387" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".387"
  %".397" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".397"
  %".401" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".401"
  %".410" = alloca i64
  store i64 0, i64* %".410"
  %".413" = alloca i64
  store i64 0, i64* %".413"
  %"$phi184.1" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi184.1"
  %".452" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".452"
  %".455" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".455"
  %".481" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".481"
  %".487" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".487"
  %"$phi188.2" = alloca i64
  store i64 0, i64* %"$phi188.2"
  %".504" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504"
  %".555" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555"
  %"score.2" = alloca double
  store double 0.0, double* %"score.2"
  %"newmax" = alloca double
  store double 0.0, double* %"newmax"
  %"newmax.2" = alloca double
  store double 0.0, double* %"newmax.2"
  %"factor.2" = alloca double
  store double 0.0, double* %"factor.2"
  %"numer.4" = alloca double
  store double 0.0, double* %"numer.4"
  %"weight" = alloca double
  store double 0.0, double* %"weight"
  %"denom.1" = alloca double
  store double 0.0, double* %"denom.1"
  %".706" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706"
  %".834" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834"
  %".899" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899"
  %".966" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966"
  br label %"B0"
B0:
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides.1", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides.2", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.strides.3", {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides.4", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store i64 %"arg.n", i64* %"n"
  store i64 %"arg.d", i64* %"d"
  store i64 %"arg.w", i64* %"w"
  store i64 %"arg.scale", i64* %"scale"
  %".87" = trunc i64 1 to i32
  %".88" = call i32 @"llvm.nvvm.read.ptx.sreg.tid.x"()
  %".89" = sext i32 %".88" to i64
  %".90" = call i32 @"llvm.nvvm.read.ptx.sreg.ntid.x"()
  %".91" = sext i32 %".90" to i64
  %".92" = call i32 @"llvm.nvvm.read.ptx.sreg.ctaid.x"()
  %".93" = sext i32 %".92" to i64
  %".94" = mul i64 %".91", %".93"
  %".95" = add i64 %".94", %".89"
  %".97" = load i64, i64* %"t"
  store i64 %".95", i64* %"t"
  %".99" = load i64, i64* %"w"
  %".100" = add nsw i64 %".99", 1
  %".101" = mul nsw i64 %"arg.m", %".100"
  %".102" = load i64, i64* %"t"
  %".103" = icmp slt i64 %".102", %".101"
  br i1 %".103", label %"B68", label %"B518"
B68:
  %".105" = load i64, i64* %"w"
  %".106" = add nsw i64 %".105", 1
  %".107" = load i64, i64* %"t"
  %".110" = icmp eq i64 %".106", 0
  br i1 %".110", label %"B68.if", label %"B68.else", !prof !1
B134:
  %".275" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi134.0"
  store {i64, i1} zeroinitializer, {i64, i1}* %".276"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".279"
  store {i64*, i64, i64, i64*} %".275", {i64*, i64, i64, i64*}* %".279"
  %".283" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".279", i32 0, i32 3
  %".284" = load i64*, i64** %".283"
  %".285" = load i64, i64* %".284"
  %".286" = icmp sgt i64 %".285", 0
  %".287" = getelementptr inbounds {i64, i1}, {i64, i1}* %".276", i32 0, i32 1
  store i1 %".286", i1* %".287"
  br i1 %".286", label %"B134.if", label %"B134.endif"
B138:
  %".321" = load i64, i64* %"$phi138.1"
  %".323" = load i64, i64* %"j"
  store i64 %".321", i64* %"j"
  %".325" = load i64, i64* %"$phi138.1"
  store i64 0, i64* %"$phi138.1"
  %".327" = load {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %".328" = load i64, i64* %"row"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %".327", {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329"
  %".333" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329", i32 0, i32 5
  %".334" = getelementptr inbounds [1 x i64], [1 x i64]* %".333", i32 0, i32 0
  %".335" = load i64, i64* %".334", !range !3
  %".336" = insertvalue [1 x i64] undef, i64 %".335", 0
  %".337" = extractvalue [1 x i64] %".336", 0
  %".338" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329", i32 0, i32 6
  %".339" = load [1 x i64], [1 x i64]* %".338"
  %".340" = extractvalue [1 x i64] %".339", 0
  %".341" = icmp slt i64 %".328", 0
  %".342" = add i64 %".328", %".337"
  %".343" = select  i1 %".341", i64 %".342", i64 %".328"
  %".344" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329", i32 0, i32 5
  %".345" = getelementptr inbounds [1 x i64], [1 x i64]* %".344", i32 0, i32 0
  %".346" = load i64, i64* %".345", !range !3
  %".347" = insertvalue [1 x i64] undef, i64 %".346", 0
  %".348" = extractvalue [1 x i64] %".347", 0
  %".349" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329", i32 0, i32 6
  %".350" = load [1 x i64], [1 x i64]* %".349"
  %".351" = extractvalue [1 x i64] %".350", 0
  %".352" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".329", i32 0, i32 4
  %".353" = load i32*, i32** %".352"
  %".354" = mul i64 %".343", 1
  %".355" = add i64 0, %".354"
  %".356" = getelementptr i32, i32* %".353", i64 %".355"
  %".357" = load i32, i32* %".356"
  %".358" = load i64, i64* %"j"
  %".359" = sext i32 %".357" to i64
  %".360" = icmp sle i64 %".358", %".359"
  br i1 %".360", label %"B158", label %"B156"
B156:
  %".362" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".364" = load double, double* %"maximum.2"
  %".366" = load double, double* %"maximum.3"
  store double %".364", double* %"maximum.3"
  %".368" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".370" = load double, double* %"denom.2"
  %".372" = load double, double* %"denom.3"
  store double %".370", double* %"denom.3"
  %".374" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".376" = load double, double* %"numer.2"
  %".378" = load double, double* %"numer.3"
  store double %".376", double* %"numer.3"
  %".380" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  br label %"B519"
B158:
  %".384" = load double, double* %"score.3"
  store double              0x0, double* %"score.3"
  %".386" = load i64, i64* %"d"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".387"
  %".390" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".387", i32 0, i32 0
  store i64 0, i64* %".390"
  %".392" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".387", i32 0, i32 1
  store i64 %".386", i64* %".392"
  %".394" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".387", i32 0, i32 2
  store i64 1, i64* %".394"
  %".396" = load {i64, i64, i64}, {i64, i64, i64}* %".387"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".397"
  store {i64, i64, i64} %".396", {i64, i64, i64}* %".397"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".401"
  %".404" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".397", i32 0, i32 0
  %".405" = load i64, i64* %".404"
  %".406" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".397", i32 0, i32 1
  %".407" = load i64, i64* %".406"
  %".408" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".397", i32 0, i32 2
  %".409" = load i64, i64* %".408"
  store i64 %".405", i64* %".410"
  %".415" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401", i32 0, i32 0
  store i64* %".410", i64** %".415"
  %".417" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401", i32 0, i32 1
  store i64 %".407", i64* %".417"
  %".419" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401", i32 0, i32 2
  store i64 %".409", i64* %".419"
  %".421" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401", i32 0, i32 3
  store i64* %".413", i64** %".421"
  %".423" = sub i64 %".407", %".405"
  %".424" = icmp sgt i64 %".423", 0
  %".425" = icmp sgt i64 %".409", 0
  %".426" = xor i1 %".424", %".425"
  %".427" = icmp eq i64 %".409", 0
  br i1 %".427", label %"B158.if", label %"B158.endif", !prof !1
B184:
  %".451" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi184.1"
  store {i64, i1} zeroinitializer, {i64, i1}* %".452"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".455"
  store {i64*, i64, i64, i64*} %".451", {i64*, i64, i64, i64*}* %".455"
  %".459" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".455", i32 0, i32 3
  %".460" = load i64*, i64** %".459"
  %".461" = load i64, i64* %".460"
  %".462" = icmp sgt i64 %".461", 0
  %".463" = getelementptr inbounds {i64, i1}, {i64, i1}* %".452", i32 0, i32 1
  store i1 %".462", i1* %".463"
  br i1 %".462", label %"B184.if", label %"B184.endif"
B188:
  %".497" = load i64, i64* %"$phi188.2"
  %".498" = load i64, i64* %"$phi188.2"
  store i64 0, i64* %"$phi188.2"
  %".500" = load i64, i64* %"row"
  %".501" = insertvalue [2 x i64] undef, i64 %".500", 0
  %".502" = insertvalue [2 x i64] %".501", i64 %".497", 1
  %".503" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".503", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504"
  %".508" = extractvalue [2 x i64] %".502", 0
  %".509" = extractvalue [2 x i64] %".502", 1
  %".510" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504", i32 0, i32 5
  %".511" = getelementptr inbounds [2 x i64], [2 x i64]* %".510", i32 0, i32 0
  %".512" = load i64, i64* %".511", !range !3
  %".513" = getelementptr inbounds [2 x i64], [2 x i64]* %".510", i32 0, i32 1
  %".514" = load i64, i64* %".513", !range !3
  %".515" = insertvalue [2 x i64] undef, i64 %".512", 0
  %".516" = insertvalue [2 x i64] %".515", i64 %".514", 1
  %".517" = extractvalue [2 x i64] %".516", 0
  %".518" = extractvalue [2 x i64] %".516", 1
  %".519" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504", i32 0, i32 6
  %".520" = load [2 x i64], [2 x i64]* %".519"
  %".521" = extractvalue [2 x i64] %".520", 0
  %".522" = extractvalue [2 x i64] %".520", 1
  %".523" = icmp slt i64 %".508", 0
  %".524" = add i64 %".508", %".517"
  %".525" = select  i1 %".523", i64 %".524", i64 %".508"
  %".526" = icmp slt i64 %".509", 0
  %".527" = add i64 %".509", %".518"
  %".528" = select  i1 %".526", i64 %".527", i64 %".509"
  %".529" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504", i32 0, i32 5
  %".530" = getelementptr inbounds [2 x i64], [2 x i64]* %".529", i32 0, i32 0
  %".531" = load i64, i64* %".530", !range !3
  %".532" = getelementptr inbounds [2 x i64], [2 x i64]* %".529", i32 0, i32 1
  %".533" = load i64, i64* %".532", !range !3
  %".534" = insertvalue [2 x i64] undef, i64 %".531", 0
  %".535" = insertvalue [2 x i64] %".534", i64 %".533", 1
  %".536" = extractvalue [2 x i64] %".535", 0
  %".537" = extractvalue [2 x i64] %".535", 1
  %".538" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504", i32 0, i32 6
  %".539" = load [2 x i64], [2 x i64]* %".538"
  %".540" = extractvalue [2 x i64] %".539", 0
  %".541" = extractvalue [2 x i64] %".539", 1
  %".542" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".504", i32 0, i32 4
  %".543" = load float*, float** %".542"
  %".544" = mul i64 1, %".537"
  %".545" = mul i64 %".525", %".544"
  %".546" = add i64 0, %".545"
  %".547" = mul i64 %".528", 1
  %".548" = add i64 %".546", %".547"
  %".549" = getelementptr float, float* %".543", i64 %".548"
  %".550" = load float, float* %".549"
  %".551" = load i64, i64* %"j"
  %".552" = insertvalue [2 x i64] undef, i64 %".551", 0
  %".553" = insertvalue [2 x i64] %".552", i64 %".497", 1
  %".554" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".554", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555"
  %".559" = extractvalue [2 x i64] %".553", 0
  %".560" = extractvalue [2 x i64] %".553", 1
  %".561" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555", i32 0, i32 5
  %".562" = getelementptr inbounds [2 x i64], [2 x i64]* %".561", i32 0, i32 0
  %".563" = load i64, i64* %".562", !range !3
  %".564" = getelementptr inbounds [2 x i64], [2 x i64]* %".561", i32 0, i32 1
  %".565" = load i64, i64* %".564", !range !3
  %".566" = insertvalue [2 x i64] undef, i64 %".563", 0
  %".567" = insertvalue [2 x i64] %".566", i64 %".565", 1
  %".568" = extractvalue [2 x i64] %".567", 0
  %".569" = extractvalue [2 x i64] %".567", 1
  %".570" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555", i32 0, i32 6
  %".571" = load [2 x i64], [2 x i64]* %".570"
  %".572" = extractvalue [2 x i64] %".571", 0
  %".573" = extractvalue [2 x i64] %".571", 1
  %".574" = icmp slt i64 %".559", 0
  %".575" = add i64 %".559", %".568"
  %".576" = select  i1 %".574", i64 %".575", i64 %".559"
  %".577" = icmp slt i64 %".560", 0
  %".578" = add i64 %".560", %".569"
  %".579" = select  i1 %".577", i64 %".578", i64 %".560"
  %".580" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555", i32 0, i32 5
  %".581" = getelementptr inbounds [2 x i64], [2 x i64]* %".580", i32 0, i32 0
  %".582" = load i64, i64* %".581", !range !3
  %".583" = getelementptr inbounds [2 x i64], [2 x i64]* %".580", i32 0, i32 1
  %".584" = load i64, i64* %".583", !range !3
  %".585" = insertvalue [2 x i64] undef, i64 %".582", 0
  %".586" = insertvalue [2 x i64] %".585", i64 %".584", 1
  %".587" = extractvalue [2 x i64] %".586", 0
  %".588" = extractvalue [2 x i64] %".586", 1
  %".589" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555", i32 0, i32 6
  %".590" = load [2 x i64], [2 x i64]* %".589"
  %".591" = extractvalue [2 x i64] %".590", 0
  %".592" = extractvalue [2 x i64] %".590", 1
  %".593" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".555", i32 0, i32 4
  %".594" = load float*, float** %".593"
  %".595" = mul i64 1, %".588"
  %".596" = mul i64 %".576", %".595"
  %".597" = add i64 0, %".596"
  %".598" = mul i64 %".579", 1
  %".599" = add i64 %".597", %".598"
  %".600" = getelementptr float, float* %".594", i64 %".599"
  %".601" = load float, float* %".600"
  %".602" = fmul float %".550", %".601"
  %".603" = load double, double* %"score.3"
  %".604" = fpext float %".602" to double
  %".605" = fadd double %".603", %".604"
  %".606" = load double, double* %"score.3"
  store double %".605", double* %"score.3"
  br label %"B184"
B228:
  %".609" = load i64, i64* %"$phi188.2"
  store i64 0, i64* %"$phi188.2"
  %".611" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi184.1"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi184.1"
  %".613" = load double, double* %"score.3"
  %".614" = load i64, i64* %"scale"
  %".615" = sitofp i64 %".614" to double
  %".616" = fmul double %".613", %".615"
  %".617" = load double, double* %"score.3"
  store double 0.0, double* %"score.3"
  %".620" = load double, double* %"score.2"
  store double %".616", double* %"score.2"
  %".622" = load double, double* %"score.2"
  %".624" = load double, double* %"newmax"
  store double %".622", double* %"newmax"
  %".626" = load double, double* %"newmax"
  %".628" = load double, double* %"newmax.2"
  store double %".626", double* %"newmax.2"
  %".630" = load double, double* %"denom.2"
  %".631" = fcmp ogt double %".630",              0x0
  br i1 %".631", label %"B254", label %"B268"
B254:
  %".633" = load double, double* %"newmax"
  %".634" = load double, double* %"newmax.2"
  store double %".633", double* %"newmax.2"
  %".636" = load double, double* %"newmax"
  store double 0.0, double* %"newmax"
  %".638" = load double, double* %"maximum.2"
  %".639" = load double, double* %"score.2"
  %".640" = fcmp ogt double %".638", %".639"
  br i1 %".640", label %"B264", label %"B268"
B264:
  %".642" = load double, double* %"maximum.2"
  %".643" = load double, double* %"newmax.2"
  store double %".642", double* %"newmax.2"
  br label %"B268"
B268:
  %".646" = load double, double* %"newmax"
  store double 0.0, double* %"newmax"
  %".649" = load double, double* %"factor.2"
  store double              0x0, double* %"factor.2"
  %".651" = load double, double* %"denom.2"
  %".652" = fcmp ogt double %".651",              0x0
  br i1 %".652", label %"B282", label %"B330"
B282:
  %".654" = load double, double* %"maximum.2"
  %".655" = load double, double* %"newmax.2"
  %".656" = fsub double %".654", %".655"
  %".657" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".659" = call double @"__nv_exp"(double %".656")
  %".660" = load double, double* %"factor.2"
  store double %".659", double* %"factor.2"
  br label %"B330"
B330:
  %".663" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".665" = load double, double* %"numer.2"
  %".667" = load double, double* %"numer.4"
  store double %".665", double* %"numer.4"
  %".669" = load double, double* %"score.2"
  %".670" = load double, double* %"newmax.2"
  %".671" = fsub double %".669", %".670"
  %".672" = load double, double* %"score.2"
  store double 0.0, double* %"score.2"
  %".674" = call double @"__nv_exp"(double %".671")
  %".676" = load double, double* %"weight"
  store double %".674", double* %"weight"
  %".678" = load double, double* %"denom.2"
  %".679" = load double, double* %"factor.2"
  %".680" = fmul double %".678", %".679"
  %".681" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".683" = load double, double* %"weight"
  %".684" = fadd double %".680", %".683"
  %".686" = load double, double* %"denom.1"
  store double %".684", double* %"denom.1"
  %".688" = load i64, i64* %"col"
  %".689" = load i64, i64* %"w"
  %".690" = icmp slt i64 %".688", %".689"
  br i1 %".690", label %"B404", label %"B436"
B404:
  %".692" = load double, double* %"numer.2"
  %".693" = load double, double* %"factor.2"
  %".694" = fmul double %".692", %".693"
  %".695" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".697" = load double, double* %"factor.2"
  store double 0.0, double* %"factor.2"
  %".699" = load i64, i64* %"j"
  %".700" = load i64, i64* %"col"
  %".701" = insertvalue [2 x i64] undef, i64 %".699", 0
  %".702" = insertvalue [2 x i64] %".701", i64 %".700", 1
  %".703" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".705" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".705", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706"
  %".710" = extractvalue [2 x i64] %".702", 0
  %".711" = extractvalue [2 x i64] %".702", 1
  %".712" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706", i32 0, i32 5
  %".713" = getelementptr inbounds [2 x i64], [2 x i64]* %".712", i32 0, i32 0
  %".714" = load i64, i64* %".713", !range !3
  %".715" = getelementptr inbounds [2 x i64], [2 x i64]* %".712", i32 0, i32 1
  %".716" = load i64, i64* %".715", !range !3
  %".717" = insertvalue [2 x i64] undef, i64 %".714", 0
  %".718" = insertvalue [2 x i64] %".717", i64 %".716", 1
  %".719" = extractvalue [2 x i64] %".718", 0
  %".720" = extractvalue [2 x i64] %".718", 1
  %".721" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706", i32 0, i32 6
  %".722" = load [2 x i64], [2 x i64]* %".721"
  %".723" = extractvalue [2 x i64] %".722", 0
  %".724" = extractvalue [2 x i64] %".722", 1
  %".725" = icmp slt i64 %".710", 0
  %".726" = add i64 %".710", %".719"
  %".727" = select  i1 %".725", i64 %".726", i64 %".710"
  %".728" = icmp slt i64 %".711", 0
  %".729" = add i64 %".711", %".720"
  %".730" = select  i1 %".728", i64 %".729", i64 %".711"
  %".731" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706", i32 0, i32 5
  %".732" = getelementptr inbounds [2 x i64], [2 x i64]* %".731", i32 0, i32 0
  %".733" = load i64, i64* %".732", !range !3
  %".734" = getelementptr inbounds [2 x i64], [2 x i64]* %".731", i32 0, i32 1
  %".735" = load i64, i64* %".734", !range !3
  %".736" = insertvalue [2 x i64] undef, i64 %".733", 0
  %".737" = insertvalue [2 x i64] %".736", i64 %".735", 1
  %".738" = extractvalue [2 x i64] %".737", 0
  %".739" = extractvalue [2 x i64] %".737", 1
  %".740" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706", i32 0, i32 6
  %".741" = load [2 x i64], [2 x i64]* %".740"
  %".742" = extractvalue [2 x i64] %".741", 0
  %".743" = extractvalue [2 x i64] %".741", 1
  %".744" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".706", i32 0, i32 4
  %".745" = load float*, float** %".744"
  %".746" = mul i64 1, %".739"
  %".747" = mul i64 %".727", %".746"
  %".748" = add i64 0, %".747"
  %".749" = mul i64 %".730", 1
  %".750" = add i64 %".748", %".749"
  %".751" = getelementptr float, float* %".745", i64 %".750"
  %".752" = load float, float* %".751"
  %".753" = load double, double* %"weight"
  %".754" = fpext float %".752" to double
  %".755" = fmul double %".753", %".754"
  %".756" = load double, double* %"weight"
  store double 0.0, double* %"weight"
  %".758" = fadd double %".694", %".755"
  %".759" = load double, double* %"numer.4"
  store double %".758", double* %"numer.4"
  br label %"B436"
B436:
  %".762" = load double, double* %"weight"
  store double 0.0, double* %"weight"
  %".764" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".766" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".768" = load double, double* %"factor.2"
  store double 0.0, double* %"factor.2"
  %".770" = load double, double* %"denom.1"
  %".771" = load double, double* %"denom.3"
  store double %".770", double* %"denom.3"
  %".773" = load double, double* %"denom.1"
  store double 0.0, double* %"denom.1"
  %".775" = load double, double* %"numer.4"
  %".776" = load double, double* %"numer.3"
  store double %".775", double* %"numer.3"
  %".778" = load double, double* %"numer.4"
  store double 0.0, double* %"numer.4"
  %".780" = load double, double* %"newmax.2"
  %".781" = load double, double* %"newmax.2"
  store double 0.0, double* %"newmax.2"
  %".783" = load double, double* %"maximum.3"
  store double %".780", double* %"maximum.3"
  br label %"B519"
B442:
  %".786" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  %".788" = load i64, i64* %"scale"
  store i64 0, i64* %"scale"
  %".790" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  %".792" = load {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %".794" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".796" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  %".798" = load i64, i64* %"d"
  store i64 0, i64* %"d"
  %".800" = load i64, i64* %"$phi138.1"
  store i64 0, i64* %"$phi138.1"
  %".802" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi134.0"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi134.0"
  %".804" = load double, double* %"denom.2"
  %".805" = fcmp ogt double %".804",              0x0
  br i1 %".805", label %"B454", label %"B502"
B454:
  %".807" = load i64, i64* %"col"
  %".808" = load i64, i64* %"w"
  %".809" = icmp slt i64 %".807", %".808"
  %".810" = load i64, i64* %"w"
  store i64 0, i64* %"w"
  br i1 %".809", label %"B464", label %"B486"
B464:
  %".813" = load double, double* %"numer.2"
  %".814" = load double, double* %"denom.2"
  %".815" = fcmp oeq double %".814",              0x0
  br i1 %".815", label %"B464.if", label %"B464.endif", !prof !1
B486:
  %".884" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".886" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".888" = load i64, i64* %"row"
  %".889" = load i64, i64* %"col"
  %".890" = insertvalue [2 x i64] undef, i64 %".888", 0
  %".891" = insertvalue [2 x i64] %".890", i64 %".889", 1
  %".892" = load i64, i64* %"row"
  store i64 0, i64* %"row"
  %".894" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".896" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".897" = extractvalue [2 x i64] %".891", 0
  %".898" = extractvalue [2 x i64] %".891", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".896", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899"
  %".903" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899", i32 0, i32 5
  %".904" = getelementptr inbounds [2 x i64], [2 x i64]* %".903", i32 0, i32 0
  %".905" = load i64, i64* %".904", !range !3
  %".906" = getelementptr inbounds [2 x i64], [2 x i64]* %".903", i32 0, i32 1
  %".907" = load i64, i64* %".906", !range !3
  %".908" = insertvalue [2 x i64] undef, i64 %".905", 0
  %".909" = insertvalue [2 x i64] %".908", i64 %".907", 1
  %".910" = extractvalue [2 x i64] %".909", 0
  %".911" = extractvalue [2 x i64] %".909", 1
  %".912" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899", i32 0, i32 6
  %".913" = load [2 x i64], [2 x i64]* %".912"
  %".914" = extractvalue [2 x i64] %".913", 0
  %".915" = extractvalue [2 x i64] %".913", 1
  %".916" = icmp slt i64 %".897", 0
  %".917" = add i64 %".897", %".910"
  %".918" = select  i1 %".916", i64 %".917", i64 %".897"
  %".919" = icmp slt i64 %".898", 0
  %".920" = add i64 %".898", %".911"
  %".921" = select  i1 %".919", i64 %".920", i64 %".898"
  %".922" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899", i32 0, i32 5
  %".923" = getelementptr inbounds [2 x i64], [2 x i64]* %".922", i32 0, i32 0
  %".924" = load i64, i64* %".923", !range !3
  %".925" = getelementptr inbounds [2 x i64], [2 x i64]* %".922", i32 0, i32 1
  %".926" = load i64, i64* %".925", !range !3
  %".927" = insertvalue [2 x i64] undef, i64 %".924", 0
  %".928" = insertvalue [2 x i64] %".927", i64 %".926", 1
  %".929" = extractvalue [2 x i64] %".928", 0
  %".930" = extractvalue [2 x i64] %".928", 1
  %".931" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899", i32 0, i32 6
  %".932" = load [2 x i64], [2 x i64]* %".931"
  %".933" = extractvalue [2 x i64] %".932", 0
  %".934" = extractvalue [2 x i64] %".932", 1
  %".935" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".899", i32 0, i32 4
  %".936" = load float*, float** %".935"
  %".937" = mul i64 1, %".930"
  %".938" = mul i64 %".918", %".937"
  %".939" = add i64 0, %".938"
  %".940" = mul i64 %".921", 1
  %".941" = add i64 %".939", %".940"
  %".942" = getelementptr float, float* %".936", i64 %".941"
  %".943" = fptrunc double 0x3ff0000000000000 to float
  store float %".943", float* %".942"
  %".945" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
B502:
  %".949" = load i64, i64* %"w"
  store i64 0, i64* %"w"
  %".951" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".953" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".955" = load i64, i64* %"row"
  %".956" = load i64, i64* %"col"
  %".957" = insertvalue [2 x i64] undef, i64 %".955", 0
  %".958" = insertvalue [2 x i64] %".957", i64 %".956", 1
  %".959" = load i64, i64* %"row"
  store i64 0, i64* %"row"
  %".961" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".963" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".964" = extractvalue [2 x i64] %".958", 0
  %".965" = extractvalue [2 x i64] %".958", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".963", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966"
  %".970" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966", i32 0, i32 5
  %".971" = getelementptr inbounds [2 x i64], [2 x i64]* %".970", i32 0, i32 0
  %".972" = load i64, i64* %".971", !range !3
  %".973" = getelementptr inbounds [2 x i64], [2 x i64]* %".970", i32 0, i32 1
  %".974" = load i64, i64* %".973", !range !3
  %".975" = insertvalue [2 x i64] undef, i64 %".972", 0
  %".976" = insertvalue [2 x i64] %".975", i64 %".974", 1
  %".977" = extractvalue [2 x i64] %".976", 0
  %".978" = extractvalue [2 x i64] %".976", 1
  %".979" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966", i32 0, i32 6
  %".980" = load [2 x i64], [2 x i64]* %".979"
  %".981" = extractvalue [2 x i64] %".980", 0
  %".982" = extractvalue [2 x i64] %".980", 1
  %".983" = icmp slt i64 %".964", 0
  %".984" = add i64 %".964", %".977"
  %".985" = select  i1 %".983", i64 %".984", i64 %".964"
  %".986" = icmp slt i64 %".965", 0
  %".987" = add i64 %".965", %".978"
  %".988" = select  i1 %".986", i64 %".987", i64 %".965"
  %".989" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966", i32 0, i32 5
  %".990" = getelementptr inbounds [2 x i64], [2 x i64]* %".989", i32 0, i32 0
  %".991" = load i64, i64* %".990", !range !3
  %".992" = getelementptr inbounds [2 x i64], [2 x i64]* %".989", i32 0, i32 1
  %".993" = load i64, i64* %".992", !range !3
  %".994" = insertvalue [2 x i64] undef, i64 %".991", 0
  %".995" = insertvalue [2 x i64] %".994", i64 %".993", 1
  %".996" = extractvalue [2 x i64] %".995", 0
  %".997" = extractvalue [2 x i64] %".995", 1
  %".998" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966", i32 0, i32 6
  %".999" = load [2 x i64], [2 x i64]* %".998"
  %".1000" = extractvalue [2 x i64] %".999", 0
  %".1001" = extractvalue [2 x i64] %".999", 1
  %".1002" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".966", i32 0, i32 4
  %".1003" = load float*, float** %".1002"
  %".1004" = mul i64 1, %".997"
  %".1005" = mul i64 %".985", %".1004"
  %".1006" = add i64 0, %".1005"
  %".1007" = mul i64 %".988", 1
  %".1008" = add i64 %".1006", %".1007"
  %".1009" = getelementptr float, float* %".1003", i64 %".1008"
  %".1010" = fptrunc double              0x0 to float
  store float %".1010", float* %".1009"
  %".1012" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
B518:
  %".1016" = load i64, i64* %"w"
  store i64 0, i64* %"w"
  %".1018" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"v"
  %".1020" = load i64, i64* %"t"
  store i64 0, i64* %"t"
  %".1022" = load i64, i64* %"scale"
  store i64 0, i64* %"scale"
  %".1024" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"q"
  %".1026" = load {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %".1028" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".1030" = load i64, i64* %"n"
  store i64 0, i64* %"n"
  %".1032" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"k"
  %".1034" = load i64, i64* %"d"
  store i64 0, i64* %"d"
  ret void
B519:
  %".1038" = load double, double* %"maximum.3"
  %".1039" = load double, double* %"maximum.2"
  store double %".1038", double* %"maximum.2"
  %".1041" = load double, double* %"maximum.3"
  store double 0.0, double* %"maximum.3"
  %".1043" = load double, double* %"denom.3"
  %".1044" = load double, double* %"denom.2"
  store double %".1043", double* %"denom.2"
  %".1046" = load double, double* %"denom.3"
  store double 0.0, double* %"denom.3"
  %".1048" = load double, double* %"numer.3"
  %".1049" = load double, double* %"numer.2"
  store double %".1048", double* %"numer.2"
  %".1051" = load double, double* %"numer.3"
  store double 0.0, double* %"numer.3"
  br label %"B134"
B68.if:
  store i64 %".106", i64* %"quot"
  store i64 %".106", i64* %"rem"
  br label %"B68.endif"
B68.else:
  store i64 0, i64* %".115"
  store i64 0, i64* %".118"
  %".121" = icmp eq i64 %".107", -9223372036854775808
  %".122" = icmp eq i64 %".106", -1
  %".123" = and i1 %".121", %".122"
  %".124" = xor i1 %".123", -1
  br i1 %".124", label %"B68.else.if", label %"B68.else.endif", !prof !2
B68.endif:
  %".147" = load i64, i64* %"quot"
  %".149" = load i64, i64* %"row"
  store i64 %".147", i64* %"row"
  %".151" = load i64, i64* %"w"
  %".152" = add nsw i64 %".151", 1
  %".153" = load i64, i64* %"t"
  %".156" = icmp eq i64 %".152", 0
  br i1 %".156", label %"B68.endif.if", label %"B68.endif.else", !prof !1
B68.else.if:
  %".126" = sdiv i64 %".107", %".106"
  %".127" = srem i64 %".107", %".106"
  %".128" = xor i64 %".106", %".127"
  %".129" = icmp slt i64 %".128", 0
  %".130" = icmp ne i64 %".127", 0
  %".131" = and i1 %".130", %".129"
  br i1 %".131", label %"B68.else.if.if", label %"B68.else.if.else"
B68.else.endif:
  %".142" = load i64, i64* %".115"
  %".143" = load i64, i64* %".118"
  store i64 %".142", i64* %"quot"
  store i64 %".143", i64* %"rem"
  br label %"B68.endif"
B68.else.if.if:
  %".136" = sub i64 %".126", 1
  store i64 %".136", i64* %".115"
  %".138" = add i64 %".127", %".106"
  store i64 %".138", i64* %".118"
  br label %"B68.else.if.endif"
B68.else.if.else:
  store i64 %".126", i64* %".115"
  store i64 %".127", i64* %".118"
  br label %"B68.else.if.endif"
B68.else.if.endif:
  br label %"B68.else.endif"
B68.endif.if:
  store i64 %".152", i64* %"quot.1"
  store i64 %".152", i64* %"rem.1"
  br label %"B68.endif.endif"
B68.endif.else:
  store i64 0, i64* %".161"
  store i64 0, i64* %".164"
  %".167" = icmp eq i64 %".153", -9223372036854775808
  %".168" = icmp eq i64 %".152", -1
  %".169" = and i1 %".167", %".168"
  %".170" = xor i1 %".169", -1
  br i1 %".170", label %"B68.endif.else.if", label %"B68.endif.else.endif", !prof !2
B68.endif.endif:
  %".193" = load i64, i64* %"rem.1"
  %".195" = load i64, i64* %"col"
  store i64 %".193", i64* %"col"
  %".197" = load i64, i64* %"t"
  store i64 0, i64* %"t"
  %".200" = load double, double* %"maximum.2"
  store double              0x0, double* %"maximum.2"
  %".203" = load double, double* %"denom.2"
  store double              0x0, double* %"denom.2"
  %".206" = load double, double* %"numer.2"
  store double              0x0, double* %"numer.2"
  %".208" = load i64, i64* %"n"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".209"
  %".212" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".209", i32 0, i32 0
  store i64 0, i64* %".212"
  %".214" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".209", i32 0, i32 1
  store i64 %".208", i64* %".214"
  %".216" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".209", i32 0, i32 2
  store i64 1, i64* %".216"
  %".218" = load {i64, i64, i64}, {i64, i64, i64}* %".209"
  %".219" = load i64, i64* %"n"
  store i64 0, i64* %"n"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".221"
  store {i64, i64, i64} %".218", {i64, i64, i64}* %".221"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".225"
  %".228" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".221", i32 0, i32 0
  %".229" = load i64, i64* %".228"
  %".230" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".221", i32 0, i32 1
  %".231" = load i64, i64* %".230"
  %".232" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".221", i32 0, i32 2
  %".233" = load i64, i64* %".232"
  store i64 %".229", i64* %".234"
  %".239" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225", i32 0, i32 0
  store i64* %".234", i64** %".239"
  %".241" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225", i32 0, i32 1
  store i64 %".231", i64* %".241"
  %".243" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225", i32 0, i32 2
  store i64 %".233", i64* %".243"
  %".245" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225", i32 0, i32 3
  store i64* %".237", i64** %".245"
  %".247" = sub i64 %".231", %".229"
  %".248" = icmp sgt i64 %".247", 0
  %".249" = icmp sgt i64 %".233", 0
  %".250" = xor i1 %".248", %".249"
  %".251" = icmp eq i64 %".233", 0
  br i1 %".251", label %"B68.endif.endif.if", label %"B68.endif.endif.endif", !prof !1
B68.endif.else.if:
  %".172" = sdiv i64 %".153", %".152"
  %".173" = srem i64 %".153", %".152"
  %".174" = xor i64 %".152", %".173"
  %".175" = icmp slt i64 %".174", 0
  %".176" = icmp ne i64 %".173", 0
  %".177" = and i1 %".176", %".175"
  br i1 %".177", label %"B68.endif.else.if.if", label %"B68.endif.else.if.else"
B68.endif.else.endif:
  %".188" = load i64, i64* %".161"
  %".189" = load i64, i64* %".164"
  store i64 %".188", i64* %"quot.1"
  store i64 %".189", i64* %"rem.1"
  br label %"B68.endif.endif"
B68.endif.else.if.if:
  %".182" = sub i64 %".172", 1
  store i64 %".182", i64* %".161"
  %".184" = add i64 %".173", %".152"
  store i64 %".184", i64* %".164"
  br label %"B68.endif.else.if.endif"
B68.endif.else.if.else:
  store i64 %".172", i64* %".161"
  store i64 %".173", i64* %".164"
  br label %"B68.endif.else.if.endif"
B68.endif.else.if.endif:
  br label %"B68.endif.else.endif"
B68.endif.endif.if:
  ret void
B68.endif.endif.endif:
  br i1 %".250", label %"B68.endif.endif.endif.if", label %"B68.endif.endif.endif.else"
B68.endif.endif.endif.if:
  %".255" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225", i32 0, i32 3
  %".256" = load i64*, i64** %".255"
  store i64 0, i64* %".256"
  br label %"B68.endif.endif.endif.endif"
B68.endif.endif.endif.else:
  %".259" = srem i64 %".247", %".233"
  %".260" = sub i64 0, %".259"
  %".261" = select  i1 %".248", i64 %".259", i64 %".260"
  %".262" = icmp sgt i64 %".261", 0
  %".263" = sdiv i64 %".247", %".233"
  %".264" = select  i1 %".262", i64 1, i64 0
  %".265" = add i64 %".263", %".264"
  %".266" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225", i32 0, i32 3
  %".267" = load i64*, i64** %".266"
  store i64 %".265", i64* %".267"
  br label %"B68.endif.endif.endif.endif"
B68.endif.endif.endif.endif:
  %".270" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".225"
  %".272" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi134.0"
  store {i64*, i64, i64, i64*} %".270", {i64*, i64, i64, i64*}* %"$phi134.0"
  br label %"B134"
B134.if:
  %".290" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".279", i32 0, i32 0
  %".291" = load i64*, i64** %".290"
  %".292" = load i64, i64* %".291"
  %".293" = getelementptr inbounds {i64, i1}, {i64, i1}* %".276", i32 0, i32 0
  store i64 %".292", i64* %".293"
  %".295" = sub nsw i64 %".285", 1
  store i64 %".295", i64* %".284"
  %".297" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".279", i32 0, i32 2
  %".298" = load i64, i64* %".297"
  %".299" = add i64 %".292", %".298"
  %".300" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".279", i32 0, i32 0
  %".301" = load i64*, i64** %".300"
  store i64 %".299", i64* %".301"
  br label %"B134.endif"
B134.endif:
  %".304" = load {i64, i1}, {i64, i1}* %".276"
  store {i64, i1} zeroinitializer, {i64, i1}* %".305"
  store {i64, i1} %".304", {i64, i1}* %".305"
  %".309" = getelementptr inbounds {i64, i1}, {i64, i1}* %".305", i32 0, i32 0
  %".310" = load i64, i64* %".309"
  store {i64, i1} zeroinitializer, {i64, i1}* %".311"
  store {i64, i1} %".304", {i64, i1}* %".311"
  %".315" = getelementptr inbounds {i64, i1}, {i64, i1}* %".311", i32 0, i32 1
  %".316" = load i1, i1* %".315"
  %".318" = load i64, i64* %"$phi138.1"
  store i64 %".310", i64* %"$phi138.1"
  br i1 %".316", label %"B138", label %"B442"
B158.if:
  ret void
B158.endif:
  br i1 %".426", label %"B158.endif.if", label %"B158.endif.else"
B158.endif.if:
  %".431" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401", i32 0, i32 3
  %".432" = load i64*, i64** %".431"
  store i64 0, i64* %".432"
  br label %"B158.endif.endif"
B158.endif.else:
  %".435" = srem i64 %".423", %".409"
  %".436" = sub i64 0, %".435"
  %".437" = select  i1 %".424", i64 %".435", i64 %".436"
  %".438" = icmp sgt i64 %".437", 0
  %".439" = sdiv i64 %".423", %".409"
  %".440" = select  i1 %".438", i64 1, i64 0
  %".441" = add i64 %".439", %".440"
  %".442" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401", i32 0, i32 3
  %".443" = load i64*, i64** %".442"
  store i64 %".441", i64* %".443"
  br label %"B158.endif.endif"
B158.endif.endif:
  %".446" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".401"
  %".448" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi184.1"
  store {i64*, i64, i64, i64*} %".446", {i64*, i64, i64, i64*}* %"$phi184.1"
  br label %"B184"
B184.if:
  %".466" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".455", i32 0, i32 0
  %".467" = load i64*, i64** %".466"
  %".468" = load i64, i64* %".467"
  %".469" = getelementptr inbounds {i64, i1}, {i64, i1}* %".452", i32 0, i32 0
  store i64 %".468", i64* %".469"
  %".471" = sub nsw i64 %".461", 1
  store i64 %".471", i64* %".460"
  %".473" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".455", i32 0, i32 2
  %".474" = load i64, i64* %".473"
  %".475" = add i64 %".468", %".474"
  %".476" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".455", i32 0, i32 0
  %".477" = load i64*, i64** %".476"
  store i64 %".475", i64* %".477"
  br label %"B184.endif"
B184.endif:
  %".480" = load {i64, i1}, {i64, i1}* %".452"
  store {i64, i1} zeroinitializer, {i64, i1}* %".481"
  store {i64, i1} %".480", {i64, i1}* %".481"
  %".485" = getelementptr inbounds {i64, i1}, {i64, i1}* %".481", i32 0, i32 0
  %".486" = load i64, i64* %".485"
  store {i64, i1} zeroinitializer, {i64, i1}* %".487"
  store {i64, i1} %".480", {i64, i1}* %".487"
  %".491" = getelementptr inbounds {i64, i1}, {i64, i1}* %".487", i32 0, i32 1
  %".492" = load i1, i1* %".491"
  %".494" = load i64, i64* %"$phi188.2"
  store i64 %".486", i64* %"$phi188.2"
  br i1 %".492", label %"B188", label %"B228"
B464.if:
  br label %"B464.endif"
B464.endif:
  %".818" = fdiv double %".813", %".814"
  %".819" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".821" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".823" = load i64, i64* %"row"
  %".824" = load i64, i64* %"col"
  %".825" = insertvalue [2 x i64] undef, i64 %".823", 0
  %".826" = insertvalue [2 x i64] %".825", i64 %".824", 1
  %".827" = load i64, i64* %"row"
  store i64 0, i64* %"row"
  %".829" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".831" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".832" = extractvalue [2 x i64] %".826", 0
  %".833" = extractvalue [2 x i64] %".826", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".831", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834"
  %".838" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834", i32 0, i32 5
  %".839" = getelementptr inbounds [2 x i64], [2 x i64]* %".838", i32 0, i32 0
  %".840" = load i64, i64* %".839", !range !3
  %".841" = getelementptr inbounds [2 x i64], [2 x i64]* %".838", i32 0, i32 1
  %".842" = load i64, i64* %".841", !range !3
  %".843" = insertvalue [2 x i64] undef, i64 %".840", 0
  %".844" = insertvalue [2 x i64] %".843", i64 %".842", 1
  %".845" = extractvalue [2 x i64] %".844", 0
  %".846" = extractvalue [2 x i64] %".844", 1
  %".847" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834", i32 0, i32 6
  %".848" = load [2 x i64], [2 x i64]* %".847"
  %".849" = extractvalue [2 x i64] %".848", 0
  %".850" = extractvalue [2 x i64] %".848", 1
  %".851" = icmp slt i64 %".832", 0
  %".852" = add i64 %".832", %".845"
  %".853" = select  i1 %".851", i64 %".852", i64 %".832"
  %".854" = icmp slt i64 %".833", 0
  %".855" = add i64 %".833", %".846"
  %".856" = select  i1 %".854", i64 %".855", i64 %".833"
  %".857" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834", i32 0, i32 5
  %".858" = getelementptr inbounds [2 x i64], [2 x i64]* %".857", i32 0, i32 0
  %".859" = load i64, i64* %".858", !range !3
  %".860" = getelementptr inbounds [2 x i64], [2 x i64]* %".857", i32 0, i32 1
  %".861" = load i64, i64* %".860", !range !3
  %".862" = insertvalue [2 x i64] undef, i64 %".859", 0
  %".863" = insertvalue [2 x i64] %".862", i64 %".861", 1
  %".864" = extractvalue [2 x i64] %".863", 0
  %".865" = extractvalue [2 x i64] %".863", 1
  %".866" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834", i32 0, i32 6
  %".867" = load [2 x i64], [2 x i64]* %".866"
  %".868" = extractvalue [2 x i64] %".867", 0
  %".869" = extractvalue [2 x i64] %".867", 1
  %".870" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".834", i32 0, i32 4
  %".871" = load float*, float** %".870"
  %".872" = mul i64 1, %".865"
  %".873" = mul i64 %".853", %".872"
  %".874" = add i64 0, %".873"
  %".875" = mul i64 %".856", 1
  %".876" = add i64 %".874", %".875"
  %".877" = getelementptr float, float* %".871", i64 %".876"
  %".878" = fptrunc double %".818" to float
  store float %".878", float* %".877"
  %".880" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
}

declare i32 @"llvm.nvvm.read.ptx.sreg.tid.x"()

declare i32 @"llvm.nvvm.read.ptx.sreg.ntid.x"()

declare i32 @"llvm.nvvm.read.ptx.sreg.ctaid.x"()

declare double @"__nv_exp"(double %".1")

@"llvm.used" = appending global [1 x i8*] [i8* bitcast (void (i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, i32*, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i64, i64, i64, i64, i64)* @"_ZN10lab_kernel6onlineB2v1B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx" to i8*)], section "llvm.metadata"
!nvvmir.version = !{ !0 }
!nvvm.annotations = !{ !4 }
!0 = !{ i32 2, i32 0, i32 3, i32 1 }
!1 = !{ !"branch_weights", i32 1, i32 99 }
!2 = !{ !"branch_weights", i32 99, i32 1 }
!3 = !{ i64 0, i64 9223372036854775807 }
!4 = !{ void (i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, i32*, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i64, i64, i64, i64, i64)* @"_ZN10lab_kernel6onlineB2v1B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx", !"kernel", i32 1 }