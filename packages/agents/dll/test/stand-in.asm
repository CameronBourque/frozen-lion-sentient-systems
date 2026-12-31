; Stands in for the game's DLL, one function an export: docs/rules/testing.md

EXTERN g_lastCall:BYTE

MakeStandIn MACRO number
stand_in_&number PROC
	mov eax, number
	jmp RecordCall
stand_in_&number ENDP
ENDM

.code
index = 0
REPT EXPORT_COUNT
	MakeStandIn %index
	index = index + 1
ENDM

; Returns the number of the export, still in eax.
RecordCall PROC
	lea r10, g_lastCall
	mov [r10], rcx
	mov [r10 + 8], rdx
	mov [r10 + 10h], r8
	mov [r10 + 18h], r9
	movsd QWORD PTR [r10 + 20h], xmm0
	movsd QWORD PTR [r10 + 28h], xmm1
	movsd QWORD PTR [r10 + 30h], xmm2
	movsd QWORD PTR [r10 + 38h], xmm3
	mov r11, [rsp + 28h]
	mov [r10 + 40h], r11
	ret
RecordCall ENDP
END
