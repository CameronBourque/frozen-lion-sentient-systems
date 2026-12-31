; One jump for each export: docs/design/agents/dll/loading.md#two-ways-in

EXTERN EnsureGameDll:PROC

MakeTarget MACRO number
	DQ resolve_&number
ENDM

MakeStub MACRO number
stub_&number PROC
	jmp QWORD PTR [g_targets + number * 8]
stub_&number ENDP

resolve_&number PROC
	mov eax, number
	jmp ResolveAndCall
resolve_&number ENDP
ENDM

.data
PUBLIC g_targets
g_targets LABEL QWORD
index = 0
REPT EXPORT_COUNT
	MakeTarget %index
	index = index + 1
ENDM

.code
index = 0
REPT EXPORT_COUNT
	MakeStub %index
	index = index + 1
ENDM

; The call must not change the registers that hold the arguments.
ResolveAndCall PROC FRAME
	push rbx
	.pushreg rbx
	sub rsp, 80h
	.allocstack 80h
	.endprolog
	mov ebx, eax
	mov [rsp + 20h], rcx
	mov [rsp + 28h], rdx
	mov [rsp + 30h], r8
	mov [rsp + 38h], r9
	movups [rsp + 40h], xmm0
	movups [rsp + 50h], xmm1
	movups [rsp + 60h], xmm2
	movups [rsp + 70h], xmm3
	call EnsureGameDll
	mov rcx, [rsp + 20h]
	mov rdx, [rsp + 28h]
	mov r8, [rsp + 30h]
	mov r9, [rsp + 38h]
	movups xmm0, [rsp + 40h]
	movups xmm1, [rsp + 50h]
	movups xmm2, [rsp + 60h]
	movups xmm3, [rsp + 70h]
	lea rax, g_targets
	mov rax, [rax + rbx * 8]
	add rsp, 80h
	pop rbx
	jmp rax
ResolveAndCall ENDP
END
