package example

import com.zegreatrob.testmints.action.annotation.ActionMint

@ActionMint
data class Add(val left: Int, val right: Int) {
    interface Dispatcher {
        fun handle(action: Add): Int
    }
}

fun generatedWrapper() = Add(2, 3).wrap()
