; ModuleID = "decode$7"
target triple = "nvptx64-nvidia-cuda"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-i128:128:128-f32:32:32-f64:64:64-v16:16:16-v32:32:32-v64:64:64-v128:128:128-n16:32:64"

@"_ZN08NumbaEnv10lab_kernel6decodeB2v7B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxxf" = common global i8* null
define void @"_ZN10lab_kernel6decodeB2v7B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxxf"(i8* %"arg.data.0", i8* %"arg.data.1", i64 %"arg.data.2", i64 %"arg.data.3", float* %"arg.data.4", i64 %"arg.data.5.0", i64 %"arg.data.5.1", i64 %"arg.data.6.0", i64 %"arg.data.6.1", i8* %"arg.out.0", i8* %"arg.out.1", i64 %"arg.out.2", i64 %"arg.out.3", float* %"arg.out.4", i64 %"arg.out.5.0", i64 %"arg.out.5.1", i64 %"arg.out.6.0", i64 %"arg.out.6.1", i64 %"arg.length", i64 %"arg.capacity", i64 %"arg.h", i64 %"arg.g", i64 %"arg.d", float %"arg.scale_divisor")
{
entry:
  %"inserted.meminfo" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.data.0", 0
  %"inserted.parent" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo", i8* %"arg.data.1", 1
  %"inserted.nitems" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent", i64 %"arg.data.2", 2
  %"inserted.itemsize" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems", i64 %"arg.data.3", 3
  %"inserted.data" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize", float* %"arg.data.4", 4
  %".27" = insertvalue [2 x i64] undef, i64 %"arg.data.5.0", 0
  %".28" = insertvalue [2 x i64] %".27", i64 %"arg.data.5.1", 1
  %"inserted.shape" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data", [2 x i64] %".28", 5
  %".29" = insertvalue [2 x i64] undef, i64 %"arg.data.6.0", 0
  %".30" = insertvalue [2 x i64] %".29", i64 %"arg.data.6.1", 1
  %"inserted.strides" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape", [2 x i64] %".30", 6
  %"inserted.meminfo.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} undef, i8* %"arg.out.0", 0
  %"inserted.parent.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.meminfo.1", i8* %"arg.out.1", 1
  %"inserted.nitems.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.parent.1", i64 %"arg.out.2", 2
  %"inserted.itemsize.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.nitems.1", i64 %"arg.out.3", 3
  %"inserted.data.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.itemsize.1", float* %"arg.out.4", 4
  %".31" = insertvalue [2 x i64] undef, i64 %"arg.out.5.0", 0
  %".32" = insertvalue [2 x i64] %".31", i64 %"arg.out.5.1", 1
  %"inserted.shape.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.data.1", [2 x i64] %".32", 5
  %".33" = insertvalue [2 x i64] undef, i64 %"arg.out.6.0", 0
  %".34" = insertvalue [2 x i64] %".33", i64 %"arg.out.6.1", 1
  %"inserted.strides.1" = insertvalue {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.shape.1", [2 x i64] %".34", 6
  %"data" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  %"out" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %"length" = alloca i64
  store i64 0, i64* %"length"
  %"capacity" = alloca i64
  store i64 0, i64* %"capacity"
  %"h" = alloca i64
  store i64 0, i64* %"h"
  %"g" = alloca i64
  store i64 0, i64* %"g"
  %"d" = alloca i64
  store i64 0, i64* %"d"
  %"scale_divisor" = alloca float
  store float 0.0, float* %"scale_divisor"
  %"t" = alloca i64
  store i64 0, i64* %"t"
  %"quot" = alloca i64
  store i64 0, i64* %"quot"
  %"rem" = alloca i64
  store i64 0, i64* %"rem"
  %".78" = alloca i64
  store i64 0, i64* %".78"
  %".81" = alloca i64
  store i64 0, i64* %".81"
  %"head" = alloca i64
  store i64 0, i64* %"head"
  %"quot.1" = alloca i64
  store i64 0, i64* %"quot.1"
  %"rem.1" = alloca i64
  store i64 0, i64* %"rem.1"
  %".123" = alloca i64
  store i64 0, i64* %".123"
  %".126" = alloca i64
  store i64 0, i64* %".126"
  %"col" = alloca i64
  store i64 0, i64* %"col"
  %"quot.2" = alloca i64
  store i64 0, i64* %"quot.2"
  %"rem.2" = alloca i64
  store i64 0, i64* %"rem.2"
  %".170" = alloca i64
  store i64 0, i64* %".170"
  %".173" = alloca i64
  store i64 0, i64* %".173"
  %"quot.3" = alloca i64
  store i64 0, i64* %"quot.3"
  %"rem.3" = alloca i64
  store i64 0, i64* %"rem.3"
  %".211" = alloca i64
  store i64 0, i64* %".211"
  %".214" = alloca i64
  store i64 0, i64* %".214"
  %"base" = alloca i64
  store i64 0, i64* %"base"
  %"maximum.2" = alloca double
  store double 0.0, double* %"maximum.2"
  %"denom.2" = alloca double
  store double 0.0, double* %"denom.2"
  %"numer.2" = alloca double
  store double 0.0, double* %"numer.2"
  %".259" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".259"
  %".271" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".271"
  %".275" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".275"
  %".284" = alloca i64
  store i64 0, i64* %".284"
  %".287" = alloca i64
  store i64 0, i64* %".287"
  %"$phi142.0" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi142.0"
  %".326" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".326"
  %".329" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".329"
  %".355" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".355"
  %".361" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".361"
  %"$phi146.1" = alloca i64
  store i64 0, i64* %"$phi146.1"
  %"j" = alloca i64
  store i64 0, i64* %"j"
  %"score.3" = alloca double
  store double 0.0, double* %"score.3"
  %".381" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".381"
  %".391" = alloca {i64, i64, i64}
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".391"
  %".395" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".395"
  %".404" = alloca i64
  store i64 0, i64* %".404"
  %".407" = alloca i64
  store i64 0, i64* %".407"
  %"$phi174.1" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi174.1"
  %".446" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".446"
  %".449" = alloca {i64*, i64, i64, i64*}
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".449"
  %".475" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".475"
  %".481" = alloca {i64, i1}
  store {i64, i1} zeroinitializer, {i64, i1}* %".481"
  %"$phi178.2" = alloca i64
  store i64 0, i64* %"$phi178.2"
  %".498" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498"
  %".553" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553"
  %"score.2" = alloca double
  store double 0.0, double* %"score.2"
  %"newmax" = alloca double
  store double 0.0, double* %"newmax"
  %"newmax.2" = alloca double
  store double 0.0, double* %"newmax.2"
  %"factor.2" = alloca double
  store double 0.0, double* %"factor.2"
  %".700" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700"
  %".799" = alloca {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799"
  br label %"B0"
B0:
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %"inserted.strides.1", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store i64 %"arg.length", i64* %"length"
  store i64 %"arg.capacity", i64* %"capacity"
  store i64 %"arg.h", i64* %"h"
  store i64 %"arg.g", i64* %"g"
  store i64 %"arg.d", i64* %"d"
  store float %"arg.scale_divisor", float* %"scale_divisor"
  %".51" = trunc i64 1 to i32
  %".52" = call i32 @"llvm.nvvm.read.ptx.sreg.tid.x"()
  %".53" = sext i32 %".52" to i64
  %".54" = call i32 @"llvm.nvvm.read.ptx.sreg.ntid.x"()
  %".55" = sext i32 %".54" to i64
  %".56" = call i32 @"llvm.nvvm.read.ptx.sreg.ctaid.x"()
  %".57" = sext i32 %".56" to i64
  %".58" = mul i64 %".55", %".57"
  %".59" = add i64 %".58", %".53"
  %".61" = load i64, i64* %"t"
  store i64 %".59", i64* %"t"
  %".63" = load i64, i64* %"h"
  %".64" = load i64, i64* %"d"
  %".65" = mul nsw i64 %".63", %".64"
  %".66" = load i64, i64* %"t"
  %".67" = icmp slt i64 %".66", %".65"
  br i1 %".67", label %"B62", label %"B518"
B62:
  %".69" = load i64, i64* %"t"
  %".70" = load i64, i64* %"d"
  %".73" = icmp eq i64 %".70", 0
  br i1 %".73", label %"B62.if", label %"B62.else", !prof !1
B142:
  %".325" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi142.0"
  store {i64, i1} zeroinitializer, {i64, i1}* %".326"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".329"
  store {i64*, i64, i64, i64*} %".325", {i64*, i64, i64, i64*}* %".329"
  %".333" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".329", i32 0, i32 3
  %".334" = load i64*, i64** %".333"
  %".335" = load i64, i64* %".334"
  %".336" = icmp sgt i64 %".335", 0
  %".337" = getelementptr inbounds {i64, i1}, {i64, i1}* %".326", i32 0, i32 1
  store i1 %".336", i1* %".337"
  br i1 %".336", label %"B142.if", label %"B142.endif"
B146:
  %".371" = load i64, i64* %"$phi146.1"
  %".373" = load i64, i64* %"j"
  store i64 %".371", i64* %"j"
  %".375" = load i64, i64* %"$phi146.1"
  store i64 0, i64* %"$phi146.1"
  %".378" = load double, double* %"score.3"
  store double              0x0, double* %"score.3"
  %".380" = load i64, i64* %"d"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".381"
  %".384" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".381", i32 0, i32 0
  store i64 0, i64* %".384"
  %".386" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".381", i32 0, i32 1
  store i64 %".380", i64* %".386"
  %".388" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".381", i32 0, i32 2
  store i64 1, i64* %".388"
  %".390" = load {i64, i64, i64}, {i64, i64, i64}* %".381"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".391"
  store {i64, i64, i64} %".390", {i64, i64, i64}* %".391"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".395"
  %".398" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".391", i32 0, i32 0
  %".399" = load i64, i64* %".398"
  %".400" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".391", i32 0, i32 1
  %".401" = load i64, i64* %".400"
  %".402" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".391", i32 0, i32 2
  %".403" = load i64, i64* %".402"
  store i64 %".399", i64* %".404"
  %".409" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395", i32 0, i32 0
  store i64* %".404", i64** %".409"
  %".411" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395", i32 0, i32 1
  store i64 %".401", i64* %".411"
  %".413" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395", i32 0, i32 2
  store i64 %".403", i64* %".413"
  %".415" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395", i32 0, i32 3
  store i64* %".407", i64** %".415"
  %".417" = sub i64 %".401", %".399"
  %".418" = icmp sgt i64 %".417", 0
  %".419" = icmp sgt i64 %".403", 0
  %".420" = xor i1 %".418", %".419"
  %".421" = icmp eq i64 %".403", 0
  br i1 %".421", label %"B146.if", label %"B146.endif", !prof !1
B174:
  %".445" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi174.1"
  store {i64, i1} zeroinitializer, {i64, i1}* %".446"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".449"
  store {i64*, i64, i64, i64*} %".445", {i64*, i64, i64, i64*}* %".449"
  %".453" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".449", i32 0, i32 3
  %".454" = load i64*, i64** %".453"
  %".455" = load i64, i64* %".454"
  %".456" = icmp sgt i64 %".455", 0
  %".457" = getelementptr inbounds {i64, i1}, {i64, i1}* %".446", i32 0, i32 1
  store i1 %".456", i1* %".457"
  br i1 %".456", label %"B174.if", label %"B174.endif"
B178:
  %".491" = load i64, i64* %"$phi178.2"
  %".492" = load i64, i64* %"$phi178.2"
  store i64 0, i64* %"$phi178.2"
  %".494" = load i64, i64* %"head"
  %".495" = insertvalue [2 x i64] undef, i64 %".494", 0
  %".496" = insertvalue [2 x i64] %".495", i64 %".491", 1
  %".497" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".497", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498"
  %".502" = extractvalue [2 x i64] %".496", 0
  %".503" = extractvalue [2 x i64] %".496", 1
  %".504" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498", i32 0, i32 5
  %".505" = getelementptr inbounds [2 x i64], [2 x i64]* %".504", i32 0, i32 0
  %".506" = load i64, i64* %".505", !range !3
  %".507" = getelementptr inbounds [2 x i64], [2 x i64]* %".504", i32 0, i32 1
  %".508" = load i64, i64* %".507", !range !3
  %".509" = insertvalue [2 x i64] undef, i64 %".506", 0
  %".510" = insertvalue [2 x i64] %".509", i64 %".508", 1
  %".511" = extractvalue [2 x i64] %".510", 0
  %".512" = extractvalue [2 x i64] %".510", 1
  %".513" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498", i32 0, i32 6
  %".514" = load [2 x i64], [2 x i64]* %".513"
  %".515" = extractvalue [2 x i64] %".514", 0
  %".516" = extractvalue [2 x i64] %".514", 1
  %".517" = icmp slt i64 %".502", 0
  %".518" = add i64 %".502", %".511"
  %".519" = select  i1 %".517", i64 %".518", i64 %".502"
  %".520" = icmp slt i64 %".503", 0
  %".521" = add i64 %".503", %".512"
  %".522" = select  i1 %".520", i64 %".521", i64 %".503"
  %".523" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498", i32 0, i32 5
  %".524" = getelementptr inbounds [2 x i64], [2 x i64]* %".523", i32 0, i32 0
  %".525" = load i64, i64* %".524", !range !3
  %".526" = getelementptr inbounds [2 x i64], [2 x i64]* %".523", i32 0, i32 1
  %".527" = load i64, i64* %".526", !range !3
  %".528" = insertvalue [2 x i64] undef, i64 %".525", 0
  %".529" = insertvalue [2 x i64] %".528", i64 %".527", 1
  %".530" = extractvalue [2 x i64] %".529", 0
  %".531" = extractvalue [2 x i64] %".529", 1
  %".532" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498", i32 0, i32 6
  %".533" = load [2 x i64], [2 x i64]* %".532"
  %".534" = extractvalue [2 x i64] %".533", 0
  %".535" = extractvalue [2 x i64] %".533", 1
  %".536" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".498", i32 0, i32 4
  %".537" = load float*, float** %".536"
  %".538" = mul i64 1, %".531"
  %".539" = mul i64 %".519", %".538"
  %".540" = add i64 0, %".539"
  %".541" = mul i64 %".522", 1
  %".542" = add i64 %".540", %".541"
  %".543" = getelementptr float, float* %".537", i64 %".542"
  %".544" = load float, float* %".543"
  %".545" = load i64, i64* %"h"
  %".546" = load i64, i64* %"base"
  %".547" = add nsw i64 %".545", %".546"
  %".548" = load i64, i64* %"j"
  %".549" = add nsw i64 %".547", %".548"
  %".550" = insertvalue [2 x i64] undef, i64 %".549", 0
  %".551" = insertvalue [2 x i64] %".550", i64 %".491", 1
  %".552" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".552", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553"
  %".557" = extractvalue [2 x i64] %".551", 0
  %".558" = extractvalue [2 x i64] %".551", 1
  %".559" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553", i32 0, i32 5
  %".560" = getelementptr inbounds [2 x i64], [2 x i64]* %".559", i32 0, i32 0
  %".561" = load i64, i64* %".560", !range !3
  %".562" = getelementptr inbounds [2 x i64], [2 x i64]* %".559", i32 0, i32 1
  %".563" = load i64, i64* %".562", !range !3
  %".564" = insertvalue [2 x i64] undef, i64 %".561", 0
  %".565" = insertvalue [2 x i64] %".564", i64 %".563", 1
  %".566" = extractvalue [2 x i64] %".565", 0
  %".567" = extractvalue [2 x i64] %".565", 1
  %".568" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553", i32 0, i32 6
  %".569" = load [2 x i64], [2 x i64]* %".568"
  %".570" = extractvalue [2 x i64] %".569", 0
  %".571" = extractvalue [2 x i64] %".569", 1
  %".572" = icmp slt i64 %".557", 0
  %".573" = add i64 %".557", %".566"
  %".574" = select  i1 %".572", i64 %".573", i64 %".557"
  %".575" = icmp slt i64 %".558", 0
  %".576" = add i64 %".558", %".567"
  %".577" = select  i1 %".575", i64 %".576", i64 %".558"
  %".578" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553", i32 0, i32 5
  %".579" = getelementptr inbounds [2 x i64], [2 x i64]* %".578", i32 0, i32 0
  %".580" = load i64, i64* %".579", !range !3
  %".581" = getelementptr inbounds [2 x i64], [2 x i64]* %".578", i32 0, i32 1
  %".582" = load i64, i64* %".581", !range !3
  %".583" = insertvalue [2 x i64] undef, i64 %".580", 0
  %".584" = insertvalue [2 x i64] %".583", i64 %".582", 1
  %".585" = extractvalue [2 x i64] %".584", 0
  %".586" = extractvalue [2 x i64] %".584", 1
  %".587" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553", i32 0, i32 6
  %".588" = load [2 x i64], [2 x i64]* %".587"
  %".589" = extractvalue [2 x i64] %".588", 0
  %".590" = extractvalue [2 x i64] %".588", 1
  %".591" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".553", i32 0, i32 4
  %".592" = load float*, float** %".591"
  %".593" = mul i64 1, %".586"
  %".594" = mul i64 %".574", %".593"
  %".595" = add i64 0, %".594"
  %".596" = mul i64 %".577", 1
  %".597" = add i64 %".595", %".596"
  %".598" = getelementptr float, float* %".592", i64 %".597"
  %".599" = load float, float* %".598"
  %".600" = fmul float %".544", %".599"
  %".601" = load double, double* %"score.3"
  %".602" = fpext float %".600" to double
  %".603" = fadd double %".601", %".602"
  %".604" = load double, double* %"score.3"
  store double %".603", double* %"score.3"
  br label %"B174"
B230:
  %".607" = load i64, i64* %"$phi178.2"
  store i64 0, i64* %"$phi178.2"
  %".609" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi174.1"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi174.1"
  %".611" = load double, double* %"score.3"
  %".612" = load float, float* %"scale_divisor"
  %".613" = fpext float %".612" to double
  %".614" = fcmp oeq double %".613",              0x0
  br i1 %".614", label %"B230.if", label %"B230.endif", !prof !1
B256:
  %".634" = load double, double* %"newmax"
  %".635" = load double, double* %"newmax.2"
  store double %".634", double* %"newmax.2"
  %".637" = load double, double* %"newmax"
  store double 0.0, double* %"newmax"
  %".639" = load double, double* %"maximum.2"
  %".640" = load double, double* %"score.2"
  %".641" = fcmp ogt double %".639", %".640"
  br i1 %".641", label %"B266", label %"B270"
B266:
  %".643" = load double, double* %"maximum.2"
  %".644" = load double, double* %"newmax.2"
  store double %".643", double* %"newmax.2"
  br label %"B270"
B270:
  %".647" = load double, double* %"newmax"
  store double 0.0, double* %"newmax"
  %".650" = load double, double* %"factor.2"
  store double              0x0, double* %"factor.2"
  %".652" = load double, double* %"denom.2"
  %".653" = fcmp ogt double %".652",              0x0
  br i1 %".653", label %"B284", label %"B350"
B284:
  %".655" = load double, double* %"maximum.2"
  %".656" = load double, double* %"newmax.2"
  %".657" = fsub double %".655", %".656"
  %".658" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".660" = fptrunc double %".657" to float
  %".661" = call float @"__nv_expf"(float %".660")
  %".662" = fpext float %".661" to double
  %".663" = load double, double* %"factor.2"
  store double %".662", double* %"factor.2"
  br label %"B350"
B350:
  %".666" = load double, double* %"score.2"
  %".667" = load double, double* %"newmax.2"
  %".668" = fsub double %".666", %".667"
  %".669" = load double, double* %"score.2"
  store double 0.0, double* %"score.2"
  %".671" = fptrunc double %".668" to float
  %".672" = call float @"__nv_expf"(float %".671")
  %".673" = load double, double* %"denom.2"
  %".674" = load double, double* %"factor.2"
  %".675" = fmul double %".673", %".674"
  %".676" = fpext float %".672" to double
  %".677" = fadd double %".675", %".676"
  %".678" = load double, double* %"denom.2"
  store double %".677", double* %"denom.2"
  %".680" = load double, double* %"numer.2"
  %".681" = load double, double* %"factor.2"
  %".682" = fmul double %".680", %".681"
  %".683" = load double, double* %"factor.2"
  store double 0.0, double* %"factor.2"
  %".685" = load i64, i64* %"g"
  %".686" = load i64, i64* %"capacity"
  %".687" = mul nsw i64 %".685", %".686"
  %".688" = load i64, i64* %"h"
  %".689" = add nsw i64 %".688", %".687"
  %".690" = load i64, i64* %"base"
  %".691" = add nsw i64 %".689", %".690"
  %".692" = load i64, i64* %"j"
  %".693" = add nsw i64 %".691", %".692"
  %".694" = load i64, i64* %"j"
  store i64 0, i64* %"j"
  %".696" = load i64, i64* %"col"
  %".697" = insertvalue [2 x i64] undef, i64 %".693", 0
  %".698" = insertvalue [2 x i64] %".697", i64 %".696", 1
  %".699" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".699", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700"
  %".704" = extractvalue [2 x i64] %".698", 0
  %".705" = extractvalue [2 x i64] %".698", 1
  %".706" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700", i32 0, i32 5
  %".707" = getelementptr inbounds [2 x i64], [2 x i64]* %".706", i32 0, i32 0
  %".708" = load i64, i64* %".707", !range !3
  %".709" = getelementptr inbounds [2 x i64], [2 x i64]* %".706", i32 0, i32 1
  %".710" = load i64, i64* %".709", !range !3
  %".711" = insertvalue [2 x i64] undef, i64 %".708", 0
  %".712" = insertvalue [2 x i64] %".711", i64 %".710", 1
  %".713" = extractvalue [2 x i64] %".712", 0
  %".714" = extractvalue [2 x i64] %".712", 1
  %".715" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700", i32 0, i32 6
  %".716" = load [2 x i64], [2 x i64]* %".715"
  %".717" = extractvalue [2 x i64] %".716", 0
  %".718" = extractvalue [2 x i64] %".716", 1
  %".719" = icmp slt i64 %".704", 0
  %".720" = add i64 %".704", %".713"
  %".721" = select  i1 %".719", i64 %".720", i64 %".704"
  %".722" = icmp slt i64 %".705", 0
  %".723" = add i64 %".705", %".714"
  %".724" = select  i1 %".722", i64 %".723", i64 %".705"
  %".725" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700", i32 0, i32 5
  %".726" = getelementptr inbounds [2 x i64], [2 x i64]* %".725", i32 0, i32 0
  %".727" = load i64, i64* %".726", !range !3
  %".728" = getelementptr inbounds [2 x i64], [2 x i64]* %".725", i32 0, i32 1
  %".729" = load i64, i64* %".728", !range !3
  %".730" = insertvalue [2 x i64] undef, i64 %".727", 0
  %".731" = insertvalue [2 x i64] %".730", i64 %".729", 1
  %".732" = extractvalue [2 x i64] %".731", 0
  %".733" = extractvalue [2 x i64] %".731", 1
  %".734" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700", i32 0, i32 6
  %".735" = load [2 x i64], [2 x i64]* %".734"
  %".736" = extractvalue [2 x i64] %".735", 0
  %".737" = extractvalue [2 x i64] %".735", 1
  %".738" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".700", i32 0, i32 4
  %".739" = load float*, float** %".738"
  %".740" = mul i64 1, %".733"
  %".741" = mul i64 %".721", %".740"
  %".742" = add i64 0, %".741"
  %".743" = mul i64 %".724", 1
  %".744" = add i64 %".742", %".743"
  %".745" = getelementptr float, float* %".739", i64 %".744"
  %".746" = load float, float* %".745"
  %".747" = fmul float %".672", %".746"
  %".748" = fpext float %".747" to double
  %".749" = fadd double %".682", %".748"
  %".750" = load double, double* %"numer.2"
  store double %".749", double* %"numer.2"
  %".752" = load double, double* %"newmax.2"
  %".753" = load double, double* %"newmax.2"
  store double 0.0, double* %"newmax.2"
  %".755" = load double, double* %"maximum.2"
  store double %".752", double* %"maximum.2"
  br label %"B142"
B494:
  %".758" = load float, float* %"scale_divisor"
  store float 0.0, float* %"scale_divisor"
  %".760" = load double, double* %"maximum.2"
  store double 0.0, double* %"maximum.2"
  %".762" = load i64, i64* %"h"
  store i64 0, i64* %"h"
  %".764" = load i64, i64* %"g"
  store i64 0, i64* %"g"
  %".766" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  %".768" = load i64, i64* %"d"
  store i64 0, i64* %"d"
  %".770" = load i64, i64* %"capacity"
  store i64 0, i64* %"capacity"
  %".772" = load i64, i64* %"base"
  store i64 0, i64* %"base"
  %".774" = load i64, i64* %"$phi146.1"
  store i64 0, i64* %"$phi146.1"
  %".776" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi142.0"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %"$phi142.0"
  %".778" = load double, double* %"numer.2"
  %".779" = load double, double* %"denom.2"
  %".780" = fcmp oeq double %".779",              0x0
  br i1 %".780", label %"B494.if", label %"B494.endif", !prof !1
B518:
  %".849" = load i64, i64* %"t"
  store i64 0, i64* %"t"
  %".851" = load float, float* %"scale_divisor"
  store float 0.0, float* %"scale_divisor"
  %".853" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".855" = load i64, i64* %"length"
  store i64 0, i64* %"length"
  %".857" = load i64, i64* %"h"
  store i64 0, i64* %"h"
  %".859" = load i64, i64* %"g"
  store i64 0, i64* %"g"
  %".861" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"data"
  %".863" = load i64, i64* %"d"
  store i64 0, i64* %"d"
  %".865" = load i64, i64* %"capacity"
  store i64 0, i64* %"capacity"
  ret void
B62.if:
  store i64 %".70", i64* %"quot"
  store i64 %".70", i64* %"rem"
  br label %"B62.endif"
B62.else:
  store i64 0, i64* %".78"
  store i64 0, i64* %".81"
  %".84" = icmp eq i64 %".69", -9223372036854775808
  %".85" = icmp eq i64 %".70", -1
  %".86" = and i1 %".84", %".85"
  %".87" = xor i1 %".86", -1
  br i1 %".87", label %"B62.else.if", label %"B62.else.endif", !prof !2
B62.endif:
  %".110" = load i64, i64* %"quot"
  %".112" = load i64, i64* %"head"
  store i64 %".110", i64* %"head"
  %".114" = load i64, i64* %"t"
  %".115" = load i64, i64* %"d"
  %".118" = icmp eq i64 %".115", 0
  br i1 %".118", label %"B62.endif.if", label %"B62.endif.else", !prof !1
B62.else.if:
  %".89" = sdiv i64 %".69", %".70"
  %".90" = srem i64 %".69", %".70"
  %".91" = xor i64 %".70", %".90"
  %".92" = icmp slt i64 %".91", 0
  %".93" = icmp ne i64 %".90", 0
  %".94" = and i1 %".93", %".92"
  br i1 %".94", label %"B62.else.if.if", label %"B62.else.if.else"
B62.else.endif:
  %".105" = load i64, i64* %".78"
  %".106" = load i64, i64* %".81"
  store i64 %".105", i64* %"quot"
  store i64 %".106", i64* %"rem"
  br label %"B62.endif"
B62.else.if.if:
  %".99" = sub i64 %".89", 1
  store i64 %".99", i64* %".78"
  %".101" = add i64 %".90", %".70"
  store i64 %".101", i64* %".81"
  br label %"B62.else.if.endif"
B62.else.if.else:
  store i64 %".89", i64* %".78"
  store i64 %".90", i64* %".81"
  br label %"B62.else.if.endif"
B62.else.if.endif:
  br label %"B62.else.endif"
B62.endif.if:
  store i64 %".115", i64* %"quot.1"
  store i64 %".115", i64* %"rem.1"
  br label %"B62.endif.endif"
B62.endif.else:
  store i64 0, i64* %".123"
  store i64 0, i64* %".126"
  %".129" = icmp eq i64 %".114", -9223372036854775808
  %".130" = icmp eq i64 %".115", -1
  %".131" = and i1 %".129", %".130"
  %".132" = xor i1 %".131", -1
  br i1 %".132", label %"B62.endif.else.if", label %"B62.endif.else.endif", !prof !2
B62.endif.endif:
  %".155" = load i64, i64* %"rem.1"
  %".157" = load i64, i64* %"col"
  store i64 %".155", i64* %"col"
  %".159" = load i64, i64* %"t"
  store i64 0, i64* %"t"
  %".161" = load i64, i64* %"h"
  %".162" = load i64, i64* %"g"
  %".165" = icmp eq i64 %".162", 0
  br i1 %".165", label %"B62.endif.endif.if", label %"B62.endif.endif.else", !prof !1
B62.endif.else.if:
  %".134" = sdiv i64 %".114", %".115"
  %".135" = srem i64 %".114", %".115"
  %".136" = xor i64 %".115", %".135"
  %".137" = icmp slt i64 %".136", 0
  %".138" = icmp ne i64 %".135", 0
  %".139" = and i1 %".138", %".137"
  br i1 %".139", label %"B62.endif.else.if.if", label %"B62.endif.else.if.else"
B62.endif.else.endif:
  %".150" = load i64, i64* %".123"
  %".151" = load i64, i64* %".126"
  store i64 %".150", i64* %"quot.1"
  store i64 %".151", i64* %"rem.1"
  br label %"B62.endif.endif"
B62.endif.else.if.if:
  %".144" = sub i64 %".134", 1
  store i64 %".144", i64* %".123"
  %".146" = add i64 %".135", %".115"
  store i64 %".146", i64* %".126"
  br label %"B62.endif.else.if.endif"
B62.endif.else.if.else:
  store i64 %".134", i64* %".123"
  store i64 %".135", i64* %".126"
  br label %"B62.endif.else.if.endif"
B62.endif.else.if.endif:
  br label %"B62.endif.else.endif"
B62.endif.endif.if:
  store i64 %".162", i64* %"quot.2"
  store i64 %".162", i64* %"rem.2"
  br label %"B62.endif.endif.endif"
B62.endif.endif.else:
  store i64 0, i64* %".170"
  store i64 0, i64* %".173"
  %".176" = icmp eq i64 %".161", -9223372036854775808
  %".177" = icmp eq i64 %".162", -1
  %".178" = and i1 %".176", %".177"
  %".179" = xor i1 %".178", -1
  br i1 %".179", label %"B62.endif.endif.else.if", label %"B62.endif.endif.else.endif", !prof !2
B62.endif.endif.endif:
  %".202" = load i64, i64* %"quot.2"
  %".203" = load i64, i64* %"head"
  %".206" = icmp eq i64 %".202", 0
  br i1 %".206", label %"B62.endif.endif.endif.if", label %"B62.endif.endif.endif.else", !prof !1
B62.endif.endif.else.if:
  %".181" = sdiv i64 %".161", %".162"
  %".182" = srem i64 %".161", %".162"
  %".183" = xor i64 %".162", %".182"
  %".184" = icmp slt i64 %".183", 0
  %".185" = icmp ne i64 %".182", 0
  %".186" = and i1 %".185", %".184"
  br i1 %".186", label %"B62.endif.endif.else.if.if", label %"B62.endif.endif.else.if.else"
B62.endif.endif.else.endif:
  %".197" = load i64, i64* %".170"
  %".198" = load i64, i64* %".173"
  store i64 %".197", i64* %"quot.2"
  store i64 %".198", i64* %"rem.2"
  br label %"B62.endif.endif.endif"
B62.endif.endif.else.if.if:
  %".191" = sub i64 %".181", 1
  store i64 %".191", i64* %".170"
  %".193" = add i64 %".182", %".162"
  store i64 %".193", i64* %".173"
  br label %"B62.endif.endif.else.if.endif"
B62.endif.endif.else.if.else:
  store i64 %".181", i64* %".170"
  store i64 %".182", i64* %".173"
  br label %"B62.endif.endif.else.if.endif"
B62.endif.endif.else.if.endif:
  br label %"B62.endif.endif.else.endif"
B62.endif.endif.endif.if:
  store i64 %".202", i64* %"quot.3"
  store i64 %".202", i64* %"rem.3"
  br label %"B62.endif.endif.endif.endif"
B62.endif.endif.endif.else:
  store i64 0, i64* %".211"
  store i64 0, i64* %".214"
  %".217" = icmp eq i64 %".203", -9223372036854775808
  %".218" = icmp eq i64 %".202", -1
  %".219" = and i1 %".217", %".218"
  %".220" = xor i1 %".219", -1
  br i1 %".220", label %"B62.endif.endif.endif.else.if", label %"B62.endif.endif.endif.else.endif", !prof !2
B62.endif.endif.endif.endif:
  %".243" = load i64, i64* %"quot.3"
  %".244" = load i64, i64* %"capacity"
  %".245" = mul nsw i64 %".243", %".244"
  %".247" = load i64, i64* %"base"
  store i64 %".245", i64* %"base"
  %".250" = load double, double* %"maximum.2"
  store double              0x0, double* %"maximum.2"
  %".253" = load double, double* %"denom.2"
  store double              0x0, double* %"denom.2"
  %".256" = load double, double* %"numer.2"
  store double              0x0, double* %"numer.2"
  %".258" = load i64, i64* %"length"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".259"
  %".262" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".259", i32 0, i32 0
  store i64 0, i64* %".262"
  %".264" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".259", i32 0, i32 1
  store i64 %".258", i64* %".264"
  %".266" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".259", i32 0, i32 2
  store i64 1, i64* %".266"
  %".268" = load {i64, i64, i64}, {i64, i64, i64}* %".259"
  %".269" = load i64, i64* %"length"
  store i64 0, i64* %"length"
  store {i64, i64, i64} zeroinitializer, {i64, i64, i64}* %".271"
  store {i64, i64, i64} %".268", {i64, i64, i64}* %".271"
  store {i64*, i64, i64, i64*} zeroinitializer, {i64*, i64, i64, i64*}* %".275"
  %".278" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".271", i32 0, i32 0
  %".279" = load i64, i64* %".278"
  %".280" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".271", i32 0, i32 1
  %".281" = load i64, i64* %".280"
  %".282" = getelementptr inbounds {i64, i64, i64}, {i64, i64, i64}* %".271", i32 0, i32 2
  %".283" = load i64, i64* %".282"
  store i64 %".279", i64* %".284"
  %".289" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275", i32 0, i32 0
  store i64* %".284", i64** %".289"
  %".291" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275", i32 0, i32 1
  store i64 %".281", i64* %".291"
  %".293" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275", i32 0, i32 2
  store i64 %".283", i64* %".293"
  %".295" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275", i32 0, i32 3
  store i64* %".287", i64** %".295"
  %".297" = sub i64 %".281", %".279"
  %".298" = icmp sgt i64 %".297", 0
  %".299" = icmp sgt i64 %".283", 0
  %".300" = xor i1 %".298", %".299"
  %".301" = icmp eq i64 %".283", 0
  br i1 %".301", label %"B62.endif.endif.endif.endif.if", label %"B62.endif.endif.endif.endif.endif", !prof !1
B62.endif.endif.endif.else.if:
  %".222" = sdiv i64 %".203", %".202"
  %".223" = srem i64 %".203", %".202"
  %".224" = xor i64 %".202", %".223"
  %".225" = icmp slt i64 %".224", 0
  %".226" = icmp ne i64 %".223", 0
  %".227" = and i1 %".226", %".225"
  br i1 %".227", label %"B62.endif.endif.endif.else.if.if", label %"B62.endif.endif.endif.else.if.else"
B62.endif.endif.endif.else.endif:
  %".238" = load i64, i64* %".211"
  %".239" = load i64, i64* %".214"
  store i64 %".238", i64* %"quot.3"
  store i64 %".239", i64* %"rem.3"
  br label %"B62.endif.endif.endif.endif"
B62.endif.endif.endif.else.if.if:
  %".232" = sub i64 %".222", 1
  store i64 %".232", i64* %".211"
  %".234" = add i64 %".223", %".202"
  store i64 %".234", i64* %".214"
  br label %"B62.endif.endif.endif.else.if.endif"
B62.endif.endif.endif.else.if.else:
  store i64 %".222", i64* %".211"
  store i64 %".223", i64* %".214"
  br label %"B62.endif.endif.endif.else.if.endif"
B62.endif.endif.endif.else.if.endif:
  br label %"B62.endif.endif.endif.else.endif"
B62.endif.endif.endif.endif.if:
  ret void
B62.endif.endif.endif.endif.endif:
  br i1 %".300", label %"B62.endif.endif.endif.endif.endif.if", label %"B62.endif.endif.endif.endif.endif.else"
B62.endif.endif.endif.endif.endif.if:
  %".305" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275", i32 0, i32 3
  %".306" = load i64*, i64** %".305"
  store i64 0, i64* %".306"
  br label %"B62.endif.endif.endif.endif.endif.endif"
B62.endif.endif.endif.endif.endif.else:
  %".309" = srem i64 %".297", %".283"
  %".310" = sub i64 0, %".309"
  %".311" = select  i1 %".298", i64 %".309", i64 %".310"
  %".312" = icmp sgt i64 %".311", 0
  %".313" = sdiv i64 %".297", %".283"
  %".314" = select  i1 %".312", i64 1, i64 0
  %".315" = add i64 %".313", %".314"
  %".316" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275", i32 0, i32 3
  %".317" = load i64*, i64** %".316"
  store i64 %".315", i64* %".317"
  br label %"B62.endif.endif.endif.endif.endif.endif"
B62.endif.endif.endif.endif.endif.endif:
  %".320" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".275"
  %".322" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi142.0"
  store {i64*, i64, i64, i64*} %".320", {i64*, i64, i64, i64*}* %"$phi142.0"
  br label %"B142"
B142.if:
  %".340" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".329", i32 0, i32 0
  %".341" = load i64*, i64** %".340"
  %".342" = load i64, i64* %".341"
  %".343" = getelementptr inbounds {i64, i1}, {i64, i1}* %".326", i32 0, i32 0
  store i64 %".342", i64* %".343"
  %".345" = sub nsw i64 %".335", 1
  store i64 %".345", i64* %".334"
  %".347" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".329", i32 0, i32 2
  %".348" = load i64, i64* %".347"
  %".349" = add i64 %".342", %".348"
  %".350" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".329", i32 0, i32 0
  %".351" = load i64*, i64** %".350"
  store i64 %".349", i64* %".351"
  br label %"B142.endif"
B142.endif:
  %".354" = load {i64, i1}, {i64, i1}* %".326"
  store {i64, i1} zeroinitializer, {i64, i1}* %".355"
  store {i64, i1} %".354", {i64, i1}* %".355"
  %".359" = getelementptr inbounds {i64, i1}, {i64, i1}* %".355", i32 0, i32 0
  %".360" = load i64, i64* %".359"
  store {i64, i1} zeroinitializer, {i64, i1}* %".361"
  store {i64, i1} %".354", {i64, i1}* %".361"
  %".365" = getelementptr inbounds {i64, i1}, {i64, i1}* %".361", i32 0, i32 1
  %".366" = load i1, i1* %".365"
  %".368" = load i64, i64* %"$phi146.1"
  store i64 %".360", i64* %"$phi146.1"
  br i1 %".366", label %"B146", label %"B494"
B146.if:
  ret void
B146.endif:
  br i1 %".420", label %"B146.endif.if", label %"B146.endif.else"
B146.endif.if:
  %".425" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395", i32 0, i32 3
  %".426" = load i64*, i64** %".425"
  store i64 0, i64* %".426"
  br label %"B146.endif.endif"
B146.endif.else:
  %".429" = srem i64 %".417", %".403"
  %".430" = sub i64 0, %".429"
  %".431" = select  i1 %".418", i64 %".429", i64 %".430"
  %".432" = icmp sgt i64 %".431", 0
  %".433" = sdiv i64 %".417", %".403"
  %".434" = select  i1 %".432", i64 1, i64 0
  %".435" = add i64 %".433", %".434"
  %".436" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395", i32 0, i32 3
  %".437" = load i64*, i64** %".436"
  store i64 %".435", i64* %".437"
  br label %"B146.endif.endif"
B146.endif.endif:
  %".440" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".395"
  %".442" = load {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %"$phi174.1"
  store {i64*, i64, i64, i64*} %".440", {i64*, i64, i64, i64*}* %"$phi174.1"
  br label %"B174"
B174.if:
  %".460" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".449", i32 0, i32 0
  %".461" = load i64*, i64** %".460"
  %".462" = load i64, i64* %".461"
  %".463" = getelementptr inbounds {i64, i1}, {i64, i1}* %".446", i32 0, i32 0
  store i64 %".462", i64* %".463"
  %".465" = sub nsw i64 %".455", 1
  store i64 %".465", i64* %".454"
  %".467" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".449", i32 0, i32 2
  %".468" = load i64, i64* %".467"
  %".469" = add i64 %".462", %".468"
  %".470" = getelementptr inbounds {i64*, i64, i64, i64*}, {i64*, i64, i64, i64*}* %".449", i32 0, i32 0
  %".471" = load i64*, i64** %".470"
  store i64 %".469", i64* %".471"
  br label %"B174.endif"
B174.endif:
  %".474" = load {i64, i1}, {i64, i1}* %".446"
  store {i64, i1} zeroinitializer, {i64, i1}* %".475"
  store {i64, i1} %".474", {i64, i1}* %".475"
  %".479" = getelementptr inbounds {i64, i1}, {i64, i1}* %".475", i32 0, i32 0
  %".480" = load i64, i64* %".479"
  store {i64, i1} zeroinitializer, {i64, i1}* %".481"
  store {i64, i1} %".474", {i64, i1}* %".481"
  %".485" = getelementptr inbounds {i64, i1}, {i64, i1}* %".481", i32 0, i32 1
  %".486" = load i1, i1* %".485"
  %".488" = load i64, i64* %"$phi178.2"
  store i64 %".480", i64* %"$phi178.2"
  br i1 %".486", label %"B178", label %"B230"
B230.if:
  br label %"B230.endif"
B230.endif:
  %".617" = fdiv double %".611", %".613"
  %".618" = load double, double* %"score.3"
  store double 0.0, double* %"score.3"
  %".621" = load double, double* %"score.2"
  store double %".617", double* %"score.2"
  %".623" = load double, double* %"score.2"
  %".625" = load double, double* %"newmax"
  store double %".623", double* %"newmax"
  %".627" = load double, double* %"newmax"
  %".629" = load double, double* %"newmax.2"
  store double %".627", double* %"newmax.2"
  %".631" = load double, double* %"denom.2"
  %".632" = fcmp ogt double %".631",              0x0
  br i1 %".632", label %"B256", label %"B270"
B494.if:
  br label %"B494.endif"
B494.endif:
  %".783" = fdiv double %".778", %".779"
  %".784" = load double, double* %"numer.2"
  store double 0.0, double* %"numer.2"
  %".786" = load double, double* %"denom.2"
  store double 0.0, double* %"denom.2"
  %".788" = load i64, i64* %"head"
  %".789" = load i64, i64* %"col"
  %".790" = insertvalue [2 x i64] undef, i64 %".788", 0
  %".791" = insertvalue [2 x i64] %".790", i64 %".789", 1
  %".792" = load i64, i64* %"head"
  store i64 0, i64* %"head"
  %".794" = load i64, i64* %"col"
  store i64 0, i64* %"col"
  %".796" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  %".797" = extractvalue [2 x i64] %".791", 0
  %".798" = extractvalue [2 x i64] %".791", 1
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} %".796", {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799"
  %".803" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799", i32 0, i32 5
  %".804" = getelementptr inbounds [2 x i64], [2 x i64]* %".803", i32 0, i32 0
  %".805" = load i64, i64* %".804", !range !3
  %".806" = getelementptr inbounds [2 x i64], [2 x i64]* %".803", i32 0, i32 1
  %".807" = load i64, i64* %".806", !range !3
  %".808" = insertvalue [2 x i64] undef, i64 %".805", 0
  %".809" = insertvalue [2 x i64] %".808", i64 %".807", 1
  %".810" = extractvalue [2 x i64] %".809", 0
  %".811" = extractvalue [2 x i64] %".809", 1
  %".812" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799", i32 0, i32 6
  %".813" = load [2 x i64], [2 x i64]* %".812"
  %".814" = extractvalue [2 x i64] %".813", 0
  %".815" = extractvalue [2 x i64] %".813", 1
  %".816" = icmp slt i64 %".797", 0
  %".817" = add i64 %".797", %".810"
  %".818" = select  i1 %".816", i64 %".817", i64 %".797"
  %".819" = icmp slt i64 %".798", 0
  %".820" = add i64 %".798", %".811"
  %".821" = select  i1 %".819", i64 %".820", i64 %".798"
  %".822" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799", i32 0, i32 5
  %".823" = getelementptr inbounds [2 x i64], [2 x i64]* %".822", i32 0, i32 0
  %".824" = load i64, i64* %".823", !range !3
  %".825" = getelementptr inbounds [2 x i64], [2 x i64]* %".822", i32 0, i32 1
  %".826" = load i64, i64* %".825", !range !3
  %".827" = insertvalue [2 x i64] undef, i64 %".824", 0
  %".828" = insertvalue [2 x i64] %".827", i64 %".826", 1
  %".829" = extractvalue [2 x i64] %".828", 0
  %".830" = extractvalue [2 x i64] %".828", 1
  %".831" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799", i32 0, i32 6
  %".832" = load [2 x i64], [2 x i64]* %".831"
  %".833" = extractvalue [2 x i64] %".832", 0
  %".834" = extractvalue [2 x i64] %".832", 1
  %".835" = getelementptr inbounds {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %".799", i32 0, i32 4
  %".836" = load float*, float** %".835"
  %".837" = mul i64 1, %".830"
  %".838" = mul i64 %".818", %".837"
  %".839" = add i64 0, %".838"
  %".840" = mul i64 %".821", 1
  %".841" = add i64 %".839", %".840"
  %".842" = getelementptr float, float* %".836", i64 %".841"
  %".843" = fptrunc double %".783" to float
  store float %".843", float* %".842"
  %".845" = load {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  store {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]} zeroinitializer, {i8*, i8*, i64, i64, float*, [2 x i64], [2 x i64]}* %"out"
  ret void
}

declare i32 @"llvm.nvvm.read.ptx.sreg.tid.x"()

declare i32 @"llvm.nvvm.read.ptx.sreg.ntid.x"()

declare i32 @"llvm.nvvm.read.ptx.sreg.ctaid.x"()

declare float @"__nv_expf"(float %".1")

@"llvm.used" = appending global [1 x i8*] [i8* bitcast (void (i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i64, i64, i64, i64, i64, float)* @"_ZN10lab_kernel6decodeB2v7B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxxf" to i8*)], section "llvm.metadata"
!nvvmir.version = !{ !0 }
!nvvm.annotations = !{ !4 }
!0 = !{ i32 2, i32 0, i32 3, i32 1 }
!1 = !{ !"branch_weights", i32 1, i32 99 }
!2 = !{ !"branch_weights", i32 99, i32 1 }
!3 = !{ i64 0, i64 9223372036854775807 }
!4 = !{ void (i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i8*, i8*, i64, i64, float*, i64, i64, i64, i64, i64, i64, i64, i64, i64, float)* @"_ZN10lab_kernel6decodeB2v7B74cw51cXTLSUwv1sCUt9Uw11Ew0NRRQPKiLTj0gIGIFp_2b2oLQFEYYkHSQB1OQAltAEAA_3d_3dE5ArrayIfLi2E1C7mutable7alignedE5ArrayIfLi2E1C7mutable7alignedExxxxxf", !"kernel", i32 1 }