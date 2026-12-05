; ModuleID = "online$3"
target triple = "nvptx64-nvidia-cuda"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-i128:128:128-f32:32:32-f64:64:64-v16:16:16-v32:32:32-v64:64:64-v128:128:128-n16:32:64"

@"_ZN08NumbaEnv10lab_kernel6onlineB2v3B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx" = common global i8* null
define void @"_ZN10lab_kernel6onlineB2v3B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx"(i8* %"arg.data.0", i8* %"arg.data.1", i64 %"arg.data.2", i64 %"arg.data.3", float* %"arg.data.4", i64 %"arg.data.5.0", i64 %"arg.data.5.1", i64 %"arg.data.6.0", i64 %"arg.data.6.1", i8* %"arg.pos.0", i8* %"arg.pos.1", i64 %"arg.pos.2", i64 %"arg.pos.3", i32* %"arg.pos.4", i64 %"arg.pos.5.0", i64 %"arg.pos.6.0", i8* %"arg.out.0", i8* %"arg.out.1", i64 %"arg.out.2", i64 %"arg.out.3", float* %"arg.out.4", i64 %"arg.out.5.0", i64 %"arg.out.5.1", i64 %"arg.out.6.0", i64 %"arg.out.6.1", i64 %"arg.m", i64 %"arg.n", i64 %"arg.d", i64 %"arg.w", i64 %"arg.scale_divisor")
{
entry:
  %"inserted.meminfo" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.data.0", 0
  %"inserted.parent" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo", i8* %"arg.data.1", 1
  %"inserted.nitems" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent", i64 %"arg.data.2", 2
  %"inserted.itemsize" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems", i64 %"arg.data.3", 3
  %"inserted.data" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize", float* %"arg.data.4", 4
  %".33" = insertvalue [2 x i64] undef, i64 %"arg.data.5.0", 0
  %".34" = insertvalue [2 x i64] %".33", i64 %"arg.data.5.1", 1
  %"inserted.shape" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data", [2 x i64] %".34", 5
  %".35" = insertvalue [2 x i64] undef, i64 %"arg.data.6.0", 0
  %".36" = insertvalue [2 x i64] %".35", i64 %"arg.data.6.1", 1
  %"inserted.strides" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape", [2 x i64] %".36", 6
  %"inserted.meminfo.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} undef, i8* %"arg.pos.0", 0
  %"inserted.parent.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.meminfo.1", i8* %"arg.pos.1", 1
  %"inserted.nitems.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.parent.1", i64 %"arg.pos.2", 2
  %"inserted.itemsize.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.nitems.1", i64 %"arg.pos.3", 3
  %"inserted.data.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.itemsize.1", i32* %"arg.pos.4", 4
  %".37" = insertvalue [1 x i64] undef, i64 %"arg.pos.5.0", 0
  %"inserted.shape.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.data.1", [1 x i64] %".37", 5
  %".38" = insertvalue [1 x i64] undef, i64 %"arg.pos.6.0", 0
  %"inserted.strides.1" = insertvalue {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.shape.1", [1 x i64] %".38", 6
  %"inserted.meminfo.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.out.0", 0
  %"inserted.parent.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo.2", i8* %"arg.out.1", 1
  %"inserted.nitems.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent.2", i64 %"arg.out.2", 2
  %"inserted.itemsize.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems.2", i64 %"arg.out.3", 3
  %"inserted.data.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize.2", float* %"arg.out.4", 4
  %".39" = insertvalue [2 x i64] undef, i64 %"arg.out.5.0", 0
  %".40" = insertvalue [2 x i64] %".39", i64 %"arg.out.5.1", 1
  %"inserted.shape.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data.2", [2 x i64] %".40", 5
  %".41" = insertvalue [2 x i64] undef, i64 %"arg.out.6.0", 0
  %".42" = insertvalue [2 x i64] %".41", i64 %"arg.out.6.1", 1
  %"inserted.strides.2" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape.2", [2 x i64] %".42", 6
  %"data" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  %"pos" = alloca {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %"out" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %"m" = alloca i64
  store i64 0, i64* %"m"
  %"n" = alloca i64
  store i64 0, i64* %"n"
  %"d" = alloca i64
  store i64 0, i64* %"d"
  %"w" = alloca i64
  store i64 0, i64* %"w"
  %"scale_divisor" = alloca i64
  store i64 0, i64* %"scale_divisor"
  %"t" = alloca i64
  store i64 0, i64* %"t"
  %"quot" = alloca i64
  store i64 0, i64* %"quot"
  %"rem" = alloca i64
  store i64 0, i64* %"rem"
  %".88" = alloca i64
  store i64 0, i64* %".88"
  %".91" = alloca i64
  store i64 0, i64* %".91"
  %"row" = alloca i64
  store i64 0, i64* %"row"
  %"quot.1" = alloca i64
  store i64 0, i64* %"quot.1"
  %"rem.1" = alloca i64
  store i64 0, i64* %"rem.1"
  %".134" = alloca i64
  store i64 0, i64* %".134"
  %".137" = alloca i64
  store i64 0, i64* %".137"
  %"col" = alloca i64
  store i64 0, i64* %"col"
  %"maximum.2" = alloca double
  store double 0.0, double* %"maximum.2"
  %"denom.2" = alloca double
  store double 0.0, double* %"denom.2"
  %"numer.2" = alloca double
  store double 0.0, double* %"numer.2"
  %".182" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".182"
  %".192" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".192"
  %".196" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".196"
  %".205" = alloca i64
  store i64 0, i64* %".205"
  %".208" = alloca i64
  store i64 0, i64* %".208"
  %"$phi134.0" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi134.0"
  %".247" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".247"
  %".250" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".250"
  %".276" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".276"
  %".282" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".282"
  %"$phi138.1" = alloca i64
  store i64 0, i64* %"$phi138.1"
  %"j" = alloca i64
  store i64 0, i64* %"j"
  %".300" = alloca {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300"
  %"maximum.3" = alloca double
  store double 0.0, double* %"maximum.3"
  %"denom.3" = alloca double
  store double 0.0, double* %"denom.3"
  %"numer.3" = alloca double
  store double 0.0, double* %"numer.3"
  %"score.3" = alloca double
  store double 0.0, double* %"score.3"
  %".358" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".358"
  %".368" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".368"
  %".372" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".372"
  %".381" = alloca i64
  store i64 0, i64* %".381"
  %".384" = alloca i64
  store i64 0, i64* %".384"
  %"$phi184.1" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi184.1"
  %".423" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".423"
  %".426" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".426"
  %".452" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".452"
  %".458" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".458"
  %"$phi188.2" = alloca i64
  store i64 0, i64* %"$phi188.2"
  %".475" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475"
  %".528" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528"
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
  %"weight" = alloca float
  store float 0.0, float* %"weight"
  %"denom.1" = alloca double
  store double 0.0, double* %"denom.1"
  %".690" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690"
  %".818" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818"
  %".883" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883"
  %".950" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950"
  br label %"B0"
B0:
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %"inserted.strides.1", {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides.2", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store i64 %"arg.m", i64* %"m"
  store i64 %"arg.n", i64* %"n"
  store i64 %"arg.d", i64* %"d"
  store i64 %"arg.w", i64* %"w"
  store i64 %"arg.scale_divisor", i64* %"scale_divisor"
  %".59" = trunc i64 1 to i32
  %".60" = call i32 @"llvm.nvvm.read.ptx.sreg.tid.x"()
  %".61" = sext i32 %".60" to i64
  %".62" = call i32 @"llvm.nvvm.read.ptx.sreg.ntid.x"()
  %".63" = sext i32 %".62" to i64
  %".64" = call i32 @"llvm.nvvm.read.ptx.sreg.ctaid.x"()
  %".65" = sext i32 %".64" to i64
  %".66" = mul i64 %".63", %".65"
  %".67" = add i64 %".66", %".61"
  %".69" = load i64, i64* %"t"
  store i64 %".67", i64* %"t"
  %".71" = load i64, i64* %"w"
  %".72" = add nsw i64 %".71", 1
  %".73" = load i64, i64* %"m"
  %".74" = mul nsw i64 %".73", %".72"
  %".75" = load i64, i64* %"t"
  %".76" = icmp slt i64 %".75", %".74"
  br i1 %".76", label %"B68", label %"B572"
B68:
  %".78" = load i64, i64* %"w"
  %".79" = add nsw i64 %".78", 1
  %".80" = load i64, i64* %"t"
  %".83" = icmp eq i64 %".79", 0
  br i1 %".83", label %"B68.if", label %"B68.else", !prof !1
B134:
  %".246" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi134.0"
  store {i64, i1} zeroinitializer, {i64, i1}* %".247"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".250"
  store {i64*, i64, i64, i64*} %".246", {i64*, i64, i64, i64*}* %".250"
  %".254" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".250", i32 0, i32 3
  %".255" = load i64*, i64** %".254"
  %".256" = load i64, i64* %".255"
  %".257" = icmp sgt i64 %".256", 0
  %".258" = getelementptr inbounds {i64, i1}, {i64, i1}* %".247", i32 0, i32 1
  store i1 %".257", i1* %".258"
  br i1 %".257", label %"B134.if", label %"B134.endif"
B138:
  %".292" = load i64, i64* %"$phi138.1"
  %".294" = load i64, i64* %"j"
  store i64 %".292", i64* %"j"
  %".296" = load i64, i64* %"$phi138.1"
  store i64 0, i64* %"$phi138.1"
  %".298" = load {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %".299" = load i64, i64* %"row"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} %".298", {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300"
  %".304" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300", i32 0, i32 5
  %".305" = getelementptr inbounds [1 x i64], [1 x i64]* %".304", i32 0, i32 0
  %".306" = load i64, i64* %".305", !range !3
  %".307" = insertvalue [1 x i64] undef, i64 %".306", 0
  %".308" = extractvalue [1 x i64] %".307", 0
  %".309" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300", i32 0, i32 6
  %".310" = load [1 x i64], [1 x i64]* %".309"
  %".311" = extractvalue [1 x i64] %".310", 0
  %".312" = icmp slt i64 %".299", 0
  %".313" = add i64 %".299", %".308"
  %".314" = select  i1 %".312", i64 %".313", i64 %".299"
  %".315" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300", i32 0, i32 5
  %".316" = getelementptr inbounds [1 x i64], [1 x i64]* %".315", i32 0, i32 0
  %".317" = load i64, i64* %".316", !range !3
  %".318" = insertvalue [1 x i64] undef, i64 %".317", 0
  %".319" = extractvalue [1 x i64] %".318", 0
  %".320" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300", i32 0, i32 6
  %".321" = load [1 x i64], [1 x i64]* %".320"
  %".322" = extractvalue [1 x i64] %".321", 0
  %".323" = getelementptr inbounds {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %".300", i32 0, i32 4
  %".324" = load i32*, i32** %".323"
  %".325" = mul i64 %".314", 1
  %".326" = add i64 0, %".325"
  %".327" = getelementptr i32, i32* %".324", i64 %".326"
  %".328" = load i32, i32* %".327"
  %".329" = load i64, i64* %"j"
  %".330" = sext i32 %".328" to i64
  %".331" = icmp sle i64 %".329", %".330"
  br i1 %".331", label %"B158", label %"B156"
B156:
  %".333" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".335" = load double, double* %"maximum.2"
  %".337" = load double, double* %"maximum.3"
  store double %".335", double* %"maximum.3"
  %".339" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".341" = load double, double* %"denom.2"
  %".343" = load double, double* %"denom.3"
  store double %".341", double* %"denom.3"
  %".345" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".347" = load double, double* %"numer.2"
  %".349" = load double, double* %"numer.3"
  store double %".347", double* %"numer.3"
  %".351" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  br label %"B573"
B158:
  %".355" = load double, double* %"score.3"
  store double              0x0, double* %"score.3"
  %".357" = load i64, i64* %"d"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".358"
  %".361" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".358", i32 0, i32 0
  store i64 0, i64* %".361"
  %".363" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".358", i32 0, i32 1
  store i64 %".357", i64* %".363"
  %".365" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".358", i32 0, i32 2
  store i64 1, i64* %".365"
  %".367" = load {i64, i64, i64}, {i64, i64, i64}* %".358"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".368"
  store {i64, i64, i64} %".367", {i64, i64, i64}* %".368"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".372"
  %".375" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".368", i32 0, i32 0
  %".376" = load i64, i64* %".375"
  %".377" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".368", i32 0, i32 1
  %".378" = load i64, i64* %".377"
  %".379" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".368", i32 0, i32 2
  %".380" = load i64, i64* %".379"
  store i64 %".376", i64* %".381"
  %".386" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372", i32 0, i32 0
  store i64* %".381", i64** %".386"
  %".388" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372", i32 0, i32 1
  store i64 %".378", i64* %".388"
  %".390" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372", i32 0, i32 2
  store i64 %".380", i64* %".390"
  %".392" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372", i32 0, i32 3
  store i64* %".384", i64** %".392"
  %".394" = sub i64 %".378", %".376"
  %".395" = icmp sgt i64 %".394", 0
  %".396" = icmp sgt i64 %".380", 0
  %".397" = xor i1 %".395", %".396"
  %".398" = icmp eq i64 %".380", 0
  br i1 %".398", label %"B158.if", label %"B158.endif", !prof !1
B184:
  %".422" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi184.1"
  store {i64, i1} zeroinitializer, {i64, i1}* %".423"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".426"
  store {i64*, i64, i64, i64*} %".422", {i64*, i64, i64, i64*}* %".426"
  %".430" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".426", i32 0, i32 3
  %".431" = load i64*, i64** %".430"
  %".432" = load i64, i64* %".431"
  %".433" = icmp sgt i64 %".432", 0
  %".434" = getelementptr inbounds {i64, i1}, {i64, i1}* %".423", i32 0, i32 1
  store i1 %".433", i1* %".434"
  br i1 %".433", label %"B184.if", label %"B184.endif"
B188:
  %".468" = load i64, i64* %"$phi188.2"
  %".469" = load i64, i64* %"$phi188.2"
  store i64 0, i64* %"$phi188.2"
  %".471" = load i64, i64* %"row"
  %".472" = insertvalue [2 x i64] undef, i64 %".471", 0
  %".473" = insertvalue [2 x i64] %".472", i64 %".468", 1
  %".474" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".474", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475"
  %".479" = extractvalue [2 x i64] %".473", 0
  %".480" = extractvalue [2 x i64] %".473", 1
  %".481" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475", i32 0, i32 5
  %".482" = getelementptr inbounds [2 x i64], [2 x i64]* %".481", i32 0, i32 0
  %".483" = load i64, i64* %".482", !range !3
  %".484" = getelementptr inbounds [2 x i64], [2 x i64]* %".481", i32 0, i32 1
  %".485" = load i64, i64* %".484", !range !3
  %".486" = insertvalue [2 x i64] undef, i64 %".483", 0
  %".487" = insertvalue [2 x i64] %".486", i64 %".485", 1
  %".488" = extractvalue [2 x i64] %".487", 0
  %".489" = extractvalue [2 x i64] %".487", 1
  %".490" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475", i32 0, i32 6
  %".491" = load [2 x i64], [2 x i64]* %".490"
  %".492" = extractvalue [2 x i64] %".491", 0
  %".493" = extractvalue [2 x i64] %".491", 1
  %".494" = icmp slt i64 %".479", 0
  %".495" = add i64 %".479", %".488"
  %".496" = select  i1 %".494", i64 %".495", i64 %".479"
  %".497" = icmp slt i64 %".480", 0
  %".498" = add i64 %".480", %".489"
  %".499" = select  i1 %".497", i64 %".498", i64 %".480"
  %".500" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475", i32 0, i32 5
  %".501" = getelementptr inbounds [2 x i64], [2 x i64]* %".500", i32 0, i32 0
  %".502" = load i64, i64* %".501", !range !3
  %".503" = getelementptr inbounds [2 x i64], [2 x i64]* %".500", i32 0, i32 1
  %".504" = load i64, i64* %".503", !range !3
  %".505" = insertvalue [2 x i64] undef, i64 %".502", 0
  %".506" = insertvalue [2 x i64] %".505", i64 %".504", 1
  %".507" = extractvalue [2 x i64] %".506", 0
  %".508" = extractvalue [2 x i64] %".506", 1
  %".509" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475", i32 0, i32 6
  %".510" = load [2 x i64], [2 x i64]* %".509"
  %".511" = extractvalue [2 x i64] %".510", 0
  %".512" = extractvalue [2 x i64] %".510", 1
  %".513" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".475", i32 0, i32 4
  %".514" = load float*, float** %".513"
  %".515" = mul i64 1, %".508"
  %".516" = mul i64 %".496", %".515"
  %".517" = add i64 0, %".516"
  %".518" = mul i64 %".499", 1
  %".519" = add i64 %".517", %".518"
  %".520" = getelementptr float, float* %".514", i64 %".519"
  %".521" = load float, float* %".520"
  %".522" = load i64, i64* %"m"
  %".523" = load i64, i64* %"j"
  %".524" = add nsw i64 %".522", %".523"
  %".525" = insertvalue [2 x i64] undef, i64 %".524", 0
  %".526" = insertvalue [2 x i64] %".525", i64 %".468", 1
  %".527" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".527", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528"
  %".532" = extractvalue [2 x i64] %".526", 0
  %".533" = extractvalue [2 x i64] %".526", 1
  %".534" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528", i32 0, i32 5
  %".535" = getelementptr inbounds [2 x i64], [2 x i64]* %".534", i32 0, i32 0
  %".536" = load i64, i64* %".535", !range !3
  %".537" = getelementptr inbounds [2 x i64], [2 x i64]* %".534", i32 0, i32 1
  %".538" = load i64, i64* %".537", !range !3
  %".539" = insertvalue [2 x i64] undef, i64 %".536", 0
  %".540" = insertvalue [2 x i64] %".539", i64 %".538", 1
  %".541" = extractvalue [2 x i64] %".540", 0
  %".542" = extractvalue [2 x i64] %".540", 1
  %".543" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528", i32 0, i32 6
  %".544" = load [2 x i64], [2 x i64]* %".543"
  %".545" = extractvalue [2 x i64] %".544", 0
  %".546" = extractvalue [2 x i64] %".544", 1
  %".547" = icmp slt i64 %".532", 0
  %".548" = add i64 %".532", %".541"
  %".549" = select  i1 %".547", i64 %".548", i64 %".532"
  %".550" = icmp slt i64 %".533", 0
  %".551" = add i64 %".533", %".542"
  %".552" = select  i1 %".550", i64 %".551", i64 %".533"
  %".553" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528", i32 0, i32 5
  %".554" = getelementptr inbounds [2 x i64], [2 x i64]* %".553", i32 0, i32 0
  %".555" = load i64, i64* %".554", !range !3
  %".556" = getelementptr inbounds [2 x i64], [2 x i64]* %".553", i32 0, i32 1
  %".557" = load i64, i64* %".556", !range !3
  %".558" = insertvalue [2 x i64] undef, i64 %".555", 0
  %".559" = insertvalue [2 x i64] %".558", i64 %".557", 1
  %".560" = extractvalue [2 x i64] %".559", 0
  %".561" = extractvalue [2 x i64] %".559", 1
  %".562" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528", i32 0, i32 6
  %".563" = load [2 x i64], [2 x i64]* %".562"
  %".564" = extractvalue [2 x i64] %".563", 0
  %".565" = extractvalue [2 x i64] %".563", 1
  %".566" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".528", i32 0, i32 4
  %".567" = load float*, float** %".566"
  %".568" = mul i64 1, %".561"
  %".569" = mul i64 %".549", %".568"
  %".570" = add i64 0, %".569"
  %".571" = mul i64 %".552", 1
  %".572" = add i64 %".570", %".571"
  %".573" = getelementptr float, float* %".567", i64 %".572"
  %".574" = load float, float* %".573"
  %".575" = fmul float %".521", %".574"
  %".576" = load double, double* %"score.3"
  %".577" = fpext float %".575" to double
  %".578" = fadd double %".576", %".577"
  %".579" = load double, double* %"score.3"
  store double %".578", double* %"score.3"
  br label %"B184"
B234:
  %".582" = load i64, i64* %"$phi188.2"
  store i64 0, i64* %"$phi188.2"
  %".584" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi184.1"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi184.1"
  %".586" = load double, double* %"score.3"
  %".587" = load i64, i64* %"scale_divisor"
  %".588" = sitofp i64 %".587" to double
  %".589" = fcmp oeq double %".588",              0x0
  br i1 %".589", label %"B234.if", label %"B234.endif", !prof !1
B260:
  %".609" = load double, double* %"newmax"
  %".610" = load double, double* %"newmax.2"
  store double %".609", double* %"newmax.2"
  %".612" = load double, double* %"newmax"
  store double 0.0, double* %"newmax"
  %".614" = load double, double* %"maximum.2"
  %".615" = load double, double* %"score.2"
  %".616" = fcmp ogt double %".614", %".615"
  br i1 %".616", label %"B270", label %"B274"
B270:
  %".618" = load double, double* %"maximum.2"
  %".619" = load double, double* %"newmax.2"
  store double %".618", double* %"newmax.2"
  br label %"B274"
B274:
  %".622" = load double, double* %"newmax"
  store double 0.0, double* %"newmax"
  %".625" = load double, double* %"factor.2"
  store double              0x0, double* %"factor.2"
  %".627" = load double, double* %"denom.2"
  %".628" = fcmp ogt double %".627",              0x0
  br i1 %".628", label %"B288", label %"B354"
B288:
  %".630" = load double, double* %"maximum.2"
  %".631" = load double, double* %"newmax.2"
  %".632" = fsub double %".630", %".631"
  %".633" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".635" = fptrunc double %".632" to float
  %".636" = call float @"__nv_expf"(float %".635")
  %".637" = fpext float %".636" to double
  %".638" = load double, double* %"factor.2"
  store double %".637", double* %"factor.2"
  br label %"B354"
B354:
  %".641" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".643" = load double, double* %"numer.2"
  %".645" = load double, double* %"numer.4"
  store double %".643", double* %"numer.4"
  %".647" = load double, double* %"score.2"
  %".648" = load double, double* %"newmax.2"
  %".649" = fsub double %".647", %".648"
  %".650" = load double, double* %"score.2"
  store double 0.0, double* %"score.2"
  %".652" = fptrunc double %".649" to float
  %".653" = call float @"__nv_expf"(float %".652")
  %".655" = load float, float* %"weight"
  store float %".653", float* %"weight"
  %".657" = load double, double* %"denom.2"
  %".658" = load double, double* %"factor.2"
  %".659" = fmul double %".657", %".658"
  %".660" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".662" = load float, float* %"weight"
  %".663" = fpext float %".662" to double
  %".664" = fadd double %".659", %".663"
  %".666" = load double, double* %"denom.1"
  store double %".664", double* %"denom.1"
  %".668" = load i64, i64* %"col"
  %".669" = load i64, i64* %"w"
  %".670" = icmp slt i64 %".668", %".669"
  br i1 %".670", label %"B446", label %"B490"
B446:
  %".672" = load double, double* %"numer.2"
  %".673" = load double, double* %"factor.2"
  %".674" = fmul double %".672", %".673"
  %".675" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".677" = load double, double* %"factor.2"
  store double 0.0, double* %"factor.2"
  %".679" = load i64, i64* %"m"
  %".680" = load i64, i64* %"n"
  %".681" = add nsw i64 %".679", %".680"
  %".682" = load i64, i64* %"j"
  %".683" = add nsw i64 %".681", %".682"
  %".684" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".686" = load i64, i64* %"col"
  %".687" = insertvalue [2 x i64] undef, i64 %".683", 0
  %".688" = insertvalue [2 x i64] %".687", i64 %".686", 1
  %".689" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".689", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690"
  %".694" = extractvalue [2 x i64] %".688", 0
  %".695" = extractvalue [2 x i64] %".688", 1
  %".696" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690", i32 0, i32 5
  %".697" = getelementptr inbounds [2 x i64], [2 x i64]* %".696", i32 0, i32 0
  %".698" = load i64, i64* %".697", !range !3
  %".699" = getelementptr inbounds [2 x i64], [2 x i64]* %".696", i32 0, i32 1
  %".700" = load i64, i64* %".699", !range !3
  %".701" = insertvalue [2 x i64] undef, i64 %".698", 0
  %".702" = insertvalue [2 x i64] %".701", i64 %".700", 1
  %".703" = extractvalue [2 x i64] %".702", 0
  %".704" = extractvalue [2 x i64] %".702", 1
  %".705" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690", i32 0, i32 6
  %".706" = load [2 x i64], [2 x i64]* %".705"
  %".707" = extractvalue [2 x i64] %".706", 0
  %".708" = extractvalue [2 x i64] %".706", 1
  %".709" = icmp slt i64 %".694", 0
  %".710" = add i64 %".694", %".703"
  %".711" = select  i1 %".709", i64 %".710", i64 %".694"
  %".712" = icmp slt i64 %".695", 0
  %".713" = add i64 %".695", %".704"
  %".714" = select  i1 %".712", i64 %".713", i64 %".695"
  %".715" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690", i32 0, i32 5
  %".716" = getelementptr inbounds [2 x i64], [2 x i64]* %".715", i32 0, i32 0
  %".717" = load i64, i64* %".716", !range !3
  %".718" = getelementptr inbounds [2 x i64], [2 x i64]* %".715", i32 0, i32 1
  %".719" = load i64, i64* %".718", !range !3
  %".720" = insertvalue [2 x i64] undef, i64 %".717", 0
  %".721" = insertvalue [2 x i64] %".720", i64 %".719", 1
  %".722" = extractvalue [2 x i64] %".721", 0
  %".723" = extractvalue [2 x i64] %".721", 1
  %".724" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690", i32 0, i32 6
  %".725" = load [2 x i64], [2 x i64]* %".724"
  %".726" = extractvalue [2 x i64] %".725", 0
  %".727" = extractvalue [2 x i64] %".725", 1
  %".728" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".690", i32 0, i32 4
  %".729" = load float*, float** %".728"
  %".730" = mul i64 1, %".723"
  %".731" = mul i64 %".711", %".730"
  %".732" = add i64 0, %".731"
  %".733" = mul i64 %".714", 1
  %".734" = add i64 %".732", %".733"
  %".735" = getelementptr float, float* %".729", i64 %".734"
  %".736" = load float, float* %".735"
  %".737" = load float, float* %"weight"
  %".738" = fmul float %".737", %".736"
  %".739" = load float, float* %"weight"
  store float 0.0, float* %"weight"
  %".741" = fpext float %".738" to double
  %".742" = fadd double %".674", %".741"
  %".743" = load double, double* %"numer.4"
  store double %".742", double* %"numer.4"
  br label %"B490"
B490:
  %".746" = load float, float* %"weight"
  store float 0.0, float* %"weight"
  %".748" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".750" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".752" = load double, double* %"factor.2"
  store double 0.0, double* %"factor.2"
  %".754" = load double, double* %"denom.1"
  %".755" = load double, double* %"denom.3"
  store double %".754", double* %"denom.3"
  %".757" = load double, double* %"denom.1"
  store double 0.0, double* %"denom.1"
  %".759" = load double, double* %"numer.4"
  %".760" = load double, double* %"numer.3"
  store double %".759", double* %"numer.3"
  %".762" = load double, double* %"numer.4"
  store double 0.0, double* %"numer.4"
  %".764" = load double, double* %"newmax.2"
  %".765" = load double, double* %"newmax.2"
  store double 0.0, double* %"newmax.2"
  %".767" = load double, double* %"maximum.3"
  store double %".764", double* %"maximum.3"
  br label %"B573"
B496:
  %".770" = load i64, i64* %"scale_divisor"
  store i64 0, i64* %"scale_divisor"
  %".772" = load {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %".774" = load i64, i64* %"n"
  store i64 0, i64* %"n"
  %".776" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".778" = load i64, i64* %"m"
  store i64 0, i64* %"m"
  %".780" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  %".782" = load i64, i64* %"d"
  store i64 0, i64* %"d"
  %".784" = load i64, i64* %"$phi138.1"
  store i64 0, i64* %"$phi138.1"
  %".786" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi134.0"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi134.0"
  %".788" = load double, double* %"denom.2"
  %".789" = fcmp ogt double %".788",              0x0
  br i1 %".789", label %"B508", label %"B556"
B508:
  %".791" = load i64, i64* %"col"
  %".792" = load i64, i64* %"w"
  %".793" = icmp slt i64 %".791", %".792"
  %".794" = load i64, i64* %"w"
  store i64 0, i64* %"w"
  br i1 %".793", label %"B518", label %"B540"
B518:
  %".797" = load double, double* %"numer.2"
  %".798" = load double, double* %"denom.2"
  %".799" = fcmp oeq double %".798",              0x0
  br i1 %".799", label %"B518.if", label %"B518.endif", !prof !1
B540:
  %".868" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".870" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".872" = load i64, i64* %"row"
  %".873" = load i64, i64* %"col"
  %".874" = insertvalue [2 x i64] undef, i64 %".872", 0
  %".875" = insertvalue [2 x i64] %".874", i64 %".873", 1
  %".876" = load i64, i64* %"row"
  store i64 0, i64* %"row"
  %".878" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".880" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".881" = extractvalue [2 x i64] %".875", 0
  %".882" = extractvalue [2 x i64] %".875", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".880", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883"
  %".887" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883", i32 0, i32 5
  %".888" = getelementptr inbounds [2 x i64], [2 x i64]* %".887", i32 0, i32 0
  %".889" = load i64, i64* %".888", !range !3
  %".890" = getelementptr inbounds [2 x i64], [2 x i64]* %".887", i32 0, i32 1
  %".891" = load i64, i64* %".890", !range !3
  %".892" = insertvalue [2 x i64] undef, i64 %".889", 0
  %".893" = insertvalue [2 x i64] %".892", i64 %".891", 1
  %".894" = extractvalue [2 x i64] %".893", 0
  %".895" = extractvalue [2 x i64] %".893", 1
  %".896" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883", i32 0, i32 6
  %".897" = load [2 x i64], [2 x i64]* %".896"
  %".898" = extractvalue [2 x i64] %".897", 0
  %".899" = extractvalue [2 x i64] %".897", 1
  %".900" = icmp slt i64 %".881", 0
  %".901" = add i64 %".881", %".894"
  %".902" = select  i1 %".900", i64 %".901", i64 %".881"
  %".903" = icmp slt i64 %".882", 0
  %".904" = add i64 %".882", %".895"
  %".905" = select  i1 %".903", i64 %".904", i64 %".882"
  %".906" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883", i32 0, i32 5
  %".907" = getelementptr inbounds [2 x i64], [2 x i64]* %".906", i32 0, i32 0
  %".908" = load i64, i64* %".907", !range !3
  %".909" = getelementptr inbounds [2 x i64], [2 x i64]* %".906", i32 0, i32 1
  %".910" = load i64, i64* %".909", !range !3
  %".911" = insertvalue [2 x i64] undef, i64 %".908", 0
  %".912" = insertvalue [2 x i64] %".911", i64 %".910", 1
  %".913" = extractvalue [2 x i64] %".912", 0
  %".914" = extractvalue [2 x i64] %".912", 1
  %".915" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883", i32 0, i32 6
  %".916" = load [2 x i64], [2 x i64]* %".915"
  %".917" = extractvalue [2 x i64] %".916", 0
  %".918" = extractvalue [2 x i64] %".916", 1
  %".919" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".883", i32 0, i32 4
  %".920" = load float*, float** %".919"
  %".921" = mul i64 1, %".914"
  %".922" = mul i64 %".902", %".921"
  %".923" = add i64 0, %".922"
  %".924" = mul i64 %".905", 1
  %".925" = add i64 %".923", %".924"
  %".926" = getelementptr float, float* %".920", i64 %".925"
  %".927" = fptrunc double 0x3ff0000000000000 to float
  store float %".927", float* %".926"
  %".929" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
B556:
  %".933" = load i64, i64* %"w"
  store i64 0, i64* %"w"
  %".935" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".937" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".939" = load i64, i64* %"row"
  %".940" = load i64, i64* %"col"
  %".941" = insertvalue [2 x i64] undef, i64 %".939", 0
  %".942" = insertvalue [2 x i64] %".941", i64 %".940", 1
  %".943" = load i64, i64* %"row"
  store i64 0, i64* %"row"
  %".945" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".947" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".948" = extractvalue [2 x i64] %".942", 0
  %".949" = extractvalue [2 x i64] %".942", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".947", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950"
  %".954" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950", i32 0, i32 5
  %".955" = getelementptr inbounds [2 x i64], [2 x i64]* %".954", i32 0, i32 0
  %".956" = load i64, i64* %".955", !range !3
  %".957" = getelementptr inbounds [2 x i64], [2 x i64]* %".954", i32 0, i32 1
  %".958" = load i64, i64* %".957", !range !3
  %".959" = insertvalue [2 x i64] undef, i64 %".956", 0
  %".960" = insertvalue [2 x i64] %".959", i64 %".958", 1
  %".961" = extractvalue [2 x i64] %".960", 0
  %".962" = extractvalue [2 x i64] %".960", 1
  %".963" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950", i32 0, i32 6
  %".964" = load [2 x i64], [2 x i64]* %".963"
  %".965" = extractvalue [2 x i64] %".964", 0
  %".966" = extractvalue [2 x i64] %".964", 1
  %".967" = icmp slt i64 %".948", 0
  %".968" = add i64 %".948", %".961"
  %".969" = select  i1 %".967", i64 %".968", i64 %".948"
  %".970" = icmp slt i64 %".949", 0
  %".971" = add i64 %".949", %".962"
  %".972" = select  i1 %".970", i64 %".971", i64 %".949"
  %".973" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950", i32 0, i32 5
  %".974" = getelementptr inbounds [2 x i64], [2 x i64]* %".973", i32 0, i32 0
  %".975" = load i64, i64* %".974", !range !3
  %".976" = getelementptr inbounds [2 x i64], [2 x i64]* %".973", i32 0, i32 1
  %".977" = load i64, i64* %".976", !range !3
  %".978" = insertvalue [2 x i64] undef, i64 %".975", 0
  %".979" = insertvalue [2 x i64] %".978", i64 %".977", 1
  %".980" = extractvalue [2 x i64] %".979", 0
  %".981" = extractvalue [2 x i64] %".979", 1
  %".982" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950", i32 0, i32 6
  %".983" = load [2 x i64], [2 x i64]* %".982"
  %".984" = extractvalue [2 x i64] %".983", 0
  %".985" = extractvalue [2 x i64] %".983", 1
  %".986" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".950", i32 0, i32 4
  %".987" = load float*, float** %".986"
  %".988" = mul i64 1, %".981"
  %".989" = mul i64 %".969", %".988"
  %".990" = add i64 0, %".989"
  %".991" = mul i64 %".972", 1
  %".992" = add i64 %".990", %".991"
  %".993" = getelementptr float, float* %".987", i64 %".992"
  %".994" = fptrunc double              0x0 to float
  store float %".994", float* %".993"
  %".996" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
B572:
  %".1000" = load i64, i64* %"w"
  store i64 0, i64* %"w"
  %".1002" = load i64, i64* %"t"
  store i64 0, i64* %"t"
  %".1004" = load i64, i64* %"scale_divisor"
  store i64 0, i64* %"scale_divisor"
  %".1006" = load {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  store {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]} zeroinitializer, {i8*, i8*, i64, i64, i32*, [1 x i64], [1 x i64]}* %"pos"
  %".1008" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".1010" = load i64, i64* %"n"
  store i64 0, i64* %"n"
  %".1012" = load i64, i64* %"m"
  store i64 0, i64* %"m"
  %".1014" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  %".1016" = load i64, i64* %"d"
  store i64 0, i64* %"d"
  ret void
B573:
  %".1020" = load double, double* %"maximum.3"
  %".1021" = load double, double* %"maximum.2"
  store double %".1020", double* %"maximum.2"
  %".1023" = load double, double* %"maximum.3"
  store double 0.0, double* %"maximum.3"
  %".1025" = load double, double* %"denom.3"
  %".1026" = load double, double* %"denom.2"
  store double %".1025", double* %"denom.2"
  %".1028" = load double, double* %"denom.3"
  store double 0.0, double* %"denom.3"
  %".1030" = load double, double* %"numer.3"
  %".1031" = load double, double* %"numer.2"
  store double %".1030", double* %"numer.2"
  %".1033" = load double, double* %"numer.3"
  store double 0.0, double* %"numer.3"
  br label %"B134"
B68.if:
  store i64 %".79", i64* %"quot"
  store i64 %".79", i64* %"rem"
  br label %"B68.endif"
B68.else:
  store i64 0, i64* %".88"
  store i64 0, i64* %".91"
  %".94" = icmp eq i64 %".80", -9223372036854775808
  %".95" = icmp eq i64 %".79", -1
  %".96" = and i1 %".94", %".95"
  %".97" = xor i1 %".96", -1
  br i1 %".97", label %"B68.else.if", label %"B68.else.endif", !prof !2
B68.endif:
  %".120" = load i64, i64* %"quot"
  %".122" = load i64, i64* %"row"
  store i64 %".120", i64* %"row"
  %".124" = load i64, i64* %"w"
  %".125" = add nsw i64 %".124", 1
  %".126" = load i64, i64* %"t"
  %".129" = icmp eq i64 %".125", 0
  br i1 %".129", label %"B68.endif.if", label %"B68.endif.else", !prof !1
B68.else.if:
  %".99" = sdiv i64 %".80", %".79"
  %".100" = srem i64 %".80", %".79"
  %".101" = xor i64 %".79", %".100"
  %".102" = icmp slt i64 %".101", 0
  %".103" = icmp ne i64 %".100", 0
  %".104" = and i1 %".103", %".102"
  br i1 %".104", label %"B68.else.if.if", label %"B68.else.if.else"
B68.else.endif:
  %".115" = load i64, i64* %".88"
  %".116" = load i64, i64* %".91"
  store i64 %".115", i64* %"quot"
  store i64 %".116", i64* %"rem"
  br label %"B68.endif"
B68.else.if.if:
  %".109" = sub i64 %".99", 1
  store i64 %".109", i64* %".88"
  %".111" = add i64 %".100", %".79"
  store i64 %".111", i64* %".91"
  br label %"B68.else.if.endif"
B68.else.if.else:
  store i64 %".99", i64* %".88"
  store i64 %".100", i64* %".91"
  br label %"B68.else.if.endif"
B68.else.if.endif:
  br label %"B68.else.endif"
B68.endif.if:
  store i64 %".125", i64* %"quot.1"
  store i64 %".125", i64* %"rem.1"
  br label %"B68.endif.endif"
B68.endif.else:
  store i64 0, i64* %".134"
  store i64 0, i64* %".137"
  %".140" = icmp eq i64 %".126", -9223372036854775808
  %".141" = icmp eq i64 %".125", -1
  %".142" = and i1 %".140", %".141"
  %".143" = xor i1 %".142", -1
  br i1 %".143", label %"B68.endif.else.if", label %"B68.endif.else.endif", !prof !2
B68.endif.endif:
  %".166" = load i64, i64* %"rem.1"
  %".168" = load i64, i64* %"col"
  store i64 %".166", i64* %"col"
  %".170" = load i64, i64* %"t"
  store i64 0, i64* %"t"
  %".173" = load double, double* %"maximum.2"
  store double              0x0, double* %"maximum.2"
  %".176" = load double, double* %"denom.2"
  store double              0x0, double* %"denom.2"
  %".179" = load double, double* %"numer.2"
  store double              0x0, double* %"numer.2"
  %".181" = load i64, i64* %"n"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".182"
  %".185" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".182", i32 0, i32 0
  store i64 0, i64* %".185"
  %".187" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".182", i32 0, i32 1
  store i64 %".181", i64* %".187"
  %".189" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".182", i32 0, i32 2
  store i64 1, i64* %".189"
  %".191" = load {i64, i64, i64}, {i64, i64, i64}* %".182"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".192"
  store {i64, i64, i64} %".191", {i64, i64, i64}* %".192"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".196"
  %".199" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".192", i32 0, i32 0
  %".200" = load i64, i64* %".199"
  %".201" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".192", i32 0, i32 1
  %".202" = load i64, i64* %".201"
  %".203" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".192", i32 0, i32 2
  %".204" = load i64, i64* %".203"
  store i64 %".200", i64* %".205"
  %".210" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196", i32 0, i32 0
  store i64* %".205", i64** %".210"
  %".212" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196", i32 0, i32 1
  store i64 %".202", i64* %".212"
  %".214" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196", i32 0, i32 2
  store i64 %".204", i64* %".214"
  %".216" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196", i32 0, i32 3
  store i64* %".208", i64** %".216"
  %".218" = sub i64 %".202", %".200"
  %".219" = icmp sgt i64 %".218", 0
  %".220" = icmp sgt i64 %".204", 0
  %".221" = xor i1 %".219", %".220"
  %".222" = icmp eq i64 %".204", 0
  br i1 %".222", label %"B68.endif.endif.if", label %"B68.endif.endif.endif", !prof !1
B68.endif.else.if:
  %".145" = sdiv i64 %".126", %".125"
  %".146" = srem i64 %".126", %".125"
  %".147" = xor i64 %".125", %".146"
  %".148" = icmp slt i64 %".147", 0
  %".149" = icmp ne i64 %".146", 0
  %".150" = and i1 %".149", %".148"
  br i1 %".150", label %"B68.endif.else.if.if", label %"B68.endif.else.if.else"
B68.endif.else.endif:
  %".161" = load i64, i64* %".134"
  %".162" = load i64, i64* %".137"
  store i64 %".161", i64* %"quot.1"
  store i64 %".162", i64* %"rem.1"
  br label %"B68.endif.endif"
B68.endif.else.if.if:
  %".155" = sub i64 %".145", 1
  store i64 %".155", i64* %".134"
  %".157" = add i64 %".146", %".125"
  store i64 %".157", i64* %".137"
  br label %"B68.endif.else.if.endif"
B68.endif.else.if.else:
  store i64 %".145", i64* %".134"
  store i64 %".146", i64* %".137"
  br label %"B68.endif.else.if.endif"
B68.endif.else.if.endif:
  br label %"B68.endif.else.endif"
B68.endif.endif.if:
  ret void
B68.endif.endif.endif:
  br i1 %".221", label %"B68.endif.endif.endif.if", label %"B68.endif.endif.endif.else"
B68.endif.endif.endif.if:
  %".226" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196", i32 0, i32 3
  %".227" = load i64*, i64** %".226"
  store i64 0, i64* %".227"
  br label %"B68.endif.endif.endif.endif"
B68.endif.endif.endif.else:
  %".230" = srem i64 %".218", %".204"
  %".231" = sub i64 0, %".230"
  %".232" = select  i1 %".219", i64 %".230", i64 %".231"
  %".233" = icmp sgt i64 %".232", 0
  %".234" = sdiv i64 %".218", %".204"
  %".235" = select  i1 %".233", i64 1, i64 0
  %".236" = add i64 %".234", %".235"
  %".237" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196", i32 0, i32 3
  %".238" = load i64*, i64** %".237"
  store i64 %".236", i64* %".238"
  br label %"B68.endif.endif.endif.endif"
B68.endif.endif.endif.endif:
  %".241" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".196"
  %".243" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi134.0"
  store {i64*, i64, i64, i64*} %".241", {i64*, i64, i64, i64*}* %"$phi134.0"
  br label %"B134"
B134.if:
  %".261" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".250", i32 0, i32 0
  %".262" = load i64*, i64** %".261"
  %".263" = load i64, i64* %".262"
  %".264" = getelementptr inbounds {i64, i1}, {i64, i1}* %".247", i32 0, i32 0
  store i64 %".263", i64* %".264"
  %".266" = sub nsw i64 %".256", 1
  store i64 %".266", i64* %".255"
  %".268" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".250", i32 0, i32 2
  %".269" = load i64, i64* %".268"
  %".270" = add i64 %".263", %".269"
  %".271" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".250", i32 0, i32 0
  %".272" = load i64*, i64** %".271"
  store i64 %".270", i64* %".272"
  br label %"B134.endif"
B134.endif:
  %".275" = load {i64, i1}, {i64, i1}* %".247"
  store {i64, i1} zeroinitializer, {i64, i1}* %".276"
  store {i64, i1} %".275", {i64, i1}* %".276"
  %".280" = getelementptr inbounds {i64, i1}, {i64, i1}* %".276", i32 0, i32 0
  %".281" = load i64, i64* %".280"
  store {i64, i1} zeroinitializer, {i64, i1}* %".282"
  store {i64, i1} %".275", {i64, i1}* %".282"
  %".286" = getelementptr inbounds {i64, i1}, {i64, i1}* %".282", i32 0, i32 1
  %".287" = load i1, i1* %".286"
  %".289" = load i64, i64* %"$phi138.1"
  store i64 %".281", i64* %"$phi138.1"
  br i1 %".287", label %"B138", label %"B496"
B158.if:
  ret void
B158.endif:
  br i1 %".397", label %"B158.endif.if", label %"B158.endif.else"
B158.endif.if:
  %".402" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372", i32 0, i32 3
  %".403" = load i64*, i64** %".402"
  store i64 0, i64* %".403"
  br label %"B158.endif.endif"
B158.endif.else:
  %".406" = srem i64 %".394", %".380"
  %".407" = sub i64 0, %".406"
  %".408" = select  i1 %".395", i64 %".406", i64 %".407"
  %".409" = icmp sgt i64 %".408", 0
  %".410" = sdiv i64 %".394", %".380"
  %".411" = select  i1 %".409", i64 1, i64 0
  %".412" = add i64 %".410", %".411"
  %".413" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372", i32 0, i32 3
  %".414" = load i64*, i64** %".413"
  store i64 %".412", i64* %".414"
  br label %"B158.endif.endif"
B158.endif.endif:
  %".417" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".372"
  %".419" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi184.1"
  store {i64*, i64, i64, i64*} %".417", {i64*, i64, i64, i64*}* %"$phi184.1"
  br label %"B184"
B184.if:
  %".437" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".426", i32 0, i32 0
  %".438" = load i64*, i64** %".437"
  %".439" = load i64, i64* %".438"
  %".440" = getelementptr inbounds {i64, i1}, {i64, i1}* %".423", i32 0, i32 0
  store i64 %".439", i64* %".440"
  %".442" = sub nsw i64 %".432", 1
  store i64 %".442", i64* %".431"
  %".444" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".426", i32 0, i32 2
  %".445" = load i64, i64* %".444"
  %".446" = add i64 %".439", %".445"
  %".447" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".426", i32 0, i32 0
  %".448" = load i64*, i64** %".447"
  store i64 %".446", i64* %".448"
  br label %"B184.endif"
B184.endif:
  %".451" = load {i64, i1}, {i64, i1}* %".423"
  store {i64, i1} zeroinitializer, {i64, i1}* %".452"
  store {i64, i1} %".451", {i64, i1}* %".452"
  %".456" = getelementptr inbounds {i64, i1}, {i64, i1}* %".452", i32 0, i32 0
  %".457" = load i64, i64* %".456"
  store {i64, i1} zeroinitializer, {i64, i1}* %".458"
  store {i64, i1} %".451", {i64, i1}* %".458"
  %".462" = getelementptr inbounds {i64, i1}, {i64, i1}* %".458", i32 0, i32 1
  %".463" = load i1, i1* %".462"
  %".465" = load i64, i64* %"$phi188.2"
  store i64 %".457", i64* %"$phi188.2"
  br i1 %".463", label %"B188", label %"B234"
B234.if:
  br label %"B234.endif"
B234.endif:
  %".592" = fdiv double %".586", %".588"
  %".593" = load double, double* %"score.3"
  store double 0.0, double* %"score.3"
  %".596" = load double, double* %"score.2"
  store double %".592", double* %"score.2"
  %".598" = load double, double* %"score.2"
  %".600" = load double, double* %"newmax"
  store double %".598", double* %"newmax"
  %".602" = load double, double* %"newmax"
  %".604" = load double, double* %"newmax.2"
  store double %".602", double* %"newmax.2"
  %".606" = load double, double* %"denom.2"
  %".607" = fcmp ogt double %".606",              0x0
  br i1 %".607", label %"B260", label %"B274"
B518.if:
  br label %"B518.endif"
B518.endif:
  %".802" = fdiv double %".797", %".798"
  %".803" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".805" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".807" = load i64, i64* %"row"
  %".808" = load i64, i64* %"col"
  %".809" = insertvalue [2 x i64] undef, i64 %".807", 0
  %".810" = insertvalue [2 x i64] %".809", i64 %".808", 1
  %".811" = load i64, i64* %"row"
  store i64 0, i64* %"row"
  %".813" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".815" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".816" = extractvalue [2 x i64] %".810", 0
  %".817" = extractvalue [2 x i64] %".810", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".815", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818"
  %".822" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818", i32 0, i32 5
  %".823" = getelementptr inbounds [2 x i64], [2 x i64]* %".822", i32 0, i32 0
  %".824" = load i64, i64* %".823", !range !3
  %".825" = getelementptr inbounds [2 x i64], [2 x i64]* %".822", i32 0, i32 1
  %".826" = load i64, i64* %".825", !range !3
  %".827" = insertvalue [2 x i64] undef, i64 %".824", 0
  %".828" = insertvalue [2 x i64] %".827", i64 %".826", 1
  %".829" = extractvalue [2 x i64] %".828", 0
  %".830" = extractvalue [2 x i64] %".828", 1
  %".831" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818", i32 0, i32 6
  %".832" = load [2 x i64], [2 x i64]* %".831"
  %".833" = extractvalue [2 x i64] %".832", 0
  %".834" = extractvalue [2 x i64] %".832", 1
  %".835" = icmp slt i64 %".816", 0
  %".836" = add i64 %".816", %".829"
  %".837" = select  i1 %".835", i64 %".836", i64 %".816"
  %".838" = icmp slt i64 %".817", 0
  %".839" = add i64 %".817", %".830"
  %".840" = select  i1 %".838", i64 %".839", i64 %".817"
  %".841" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818", i32 0, i32 5
  %".842" = getelementptr inbounds [2 x i64], [2 x i64]* %".841", i32 0, i32 0
  %".843" = load i64, i64* %".842", !range !3
  %".844" = getelementptr inbounds [2 x i64], [2 x i64]* %".841", i32 0, i32 1
  %".845" = load i64, i64* %".844", !range !3
  %".846" = insertvalue [2 x i64] undef, i64 %".843", 0
  %".847" = insertvalue [2 x i64] %".846", i64 %".845", 1
  %".848" = extractvalue [2 x i64] %".847", 0
  %".849" = extractvalue [2 x i64] %".847", 1
  %".850" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818", i32 0, i32 6
  %".851" = load [2 x i64], [2 x i64]* %".850"
  %".852" = extractvalue [2 x i64] %".851", 0
  %".853" = extractvalue [2 x i64] %".851", 1
  %".854" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".818", i32 0, i32 4
  %".855" = load float*, float** %".854"
  %".856" = mul i64 1, %".849"
  %".857" = mul i64 %".837", %".856"
  %".858" = add i64 0, %".857"
  %".859" = mul i64 %".840", 1
  %".860" = add i64 %".858", %".859"
  %".861" = getelementptr float, float* %".855", i64 %".860"
  %".862" = fptrunc double %".802" to float
  store float %".862", float* %".861"
  %".864" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
}

declare i32 @"llvm.nvvm.read.ptx.sreg.tid.x"()

declare i32 @"llvm.nvvm.read.ptx.sreg.ntid.x"()

declare i32 @"llvm.nvvm.read.ptx.sreg.ctaid.x"()

declare float @"__nv_expf"(float %".1")

@"llvm.used" = appending global [1 x i8*] [i8* bitcast (void (i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, i32*, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i64, i64, i64, i64, i64)* @"_ZN10lab_kernel6onlineB2v3B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx" to i8*)], section "llvm.metadata"
!nvvmir.version = !{ !0 }
!nvvm.annotations = !{ !4 }
!0 = !{ i32 2, i32 0, i32 3, i32 1 }
!1 = !{ !"branch_weights", i32 1, i32 99 }
!2 = !{ !"branch_weights", i32 99, i32 1 }
!3 = !{ i64 0, i64 9223372036854775807 }
!4 = !{ void (i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, i32*, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i64, i64, i64, i64, i64)* @"_ZN10lab_kernel6onlineB2v3B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIiLi1E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxx", !"kernel", i32 1 }